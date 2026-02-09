import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '../config/config.service';
import { AxiosRequestConfig, AxiosResponse } from 'axios';
import { firstValueFrom } from 'rxjs';

export interface RouteConfig {
  path: string;
  target: string;
  protected: boolean;
  requiredRole?: string;
  stripPrefix?: string;
  publicPaths?: string[]; // Specific paths that are public even if route is protected
  protectedPaths?: string[]; // Specific paths that are protected even if route is public
}

@Injectable()
export class ProxyService {
  private readonly logger = new Logger(ProxyService.name);
  private readonly routes: RouteConfig[] = [];

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {
    this.initializeRoutes();
  }

  /**
   * Initialize route configurations
   * Define which routes are protected and their target services
   */
  private initializeRoutes() {
    // Auth Service Routes (Protected by default, with public exceptions)
    this.routes.push({
      path: '/api/auth',
      target: this.configService.get('AUTH_REST_SERVICE_URL') || 'http://localhost:3000',
      protected: true, // Default: protected
      stripPrefix: '/api/auth',
      publicPaths: [
        '/login', // POST /api/auth/login - public
        '/register', // POST /api/auth/register - public
        '/refresh-token', // POST /api/auth/refresh-token - public
        '/forgot-password', // POST /api/auth/forgot-password - public
        '/reset-password', // POST /api/auth/reset-password - public
        '/verify-email', // GET /api/auth/verify-email - public
        '/ping', // GET /api/auth/ping - public (health check)
      ],
      // All other /api/auth/* routes require authentication:
      // - /api/auth/profile (GET, PUT)
      // - /api/auth/logout
      // - /api/auth/change-password
      // - etc.
    });

    // Media Service Routes (All protected)
    this.routes.push({
      path: '/api/media',
      target: this.configService.get('MEDIA_SERVICE_URL') || 'http://localhost:3001',
      protected: true,
      stripPrefix: '/api/media',
      // No publicPaths - all media routes require authentication
    });

    // Notification Service Routes (Protected)
    this.routes.push({
      path: '/api/notifications',
      target: this.configService.get('NOTIFICATION_SERVICE_URL') || 'http://localhost:3002',
      protected: true,
      stripPrefix: '/api/notifications',
    });

    // Example: Public route with specific protected paths
    // this.routes.push({
    //   path: '/api/public',
    //   target: 'http://localhost:3004',
    //   protected: false, // Default: public
    //   stripPrefix: '/api/public',
    //   protectedPaths: [
    //     '/admin/*',        // /api/public/admin/* - requires auth
    //     '/sensitive-data', // /api/public/sensitive-data - requires auth
    //   ],
    // });

    // Example: Role-based protection with public exceptions
    // this.routes.push({
    //   path: '/api/admin',
    //   target: 'http://localhost:3003',
    //   protected: true,
    //   requiredRole: 'admin',
    //   stripPrefix: '/api/admin',
    //   publicPaths: [
    //     '/health', // /api/admin/health - public health check
    //   ],
    // });

    this.logger.log(`Initialized ${this.routes.length} proxy routes`);
  }

  /**
   * Find matching route configuration for a given path
   */
  findRoute(path: string): RouteConfig | null {
    // Sort routes by specificity (longer paths first)
    const sortedRoutes = [...this.routes].sort((a, b) => b.path.length - a.path.length);

    for (const route of sortedRoutes) {
      if (path.startsWith(route.path)) {
        return route;
      }
    }

    return null;
  }

  /**
   * Proxy request to target service
   */
  async proxyRequest(
    method: string,
    originalPath: string,
    route: RouteConfig,
    headers: any,
    body?: any,
    query?: any,
  ): Promise<AxiosResponse> {
    try {
      // Build target URL
      let targetPath = originalPath;
      if (route.stripPrefix) {
        targetPath = originalPath.replace(route.stripPrefix, '');
        if (!targetPath.startsWith('/')) {
          targetPath = '/' + targetPath;
        }
      }

      const targetUrl = `${route.target}${targetPath}`;

      // Prepare headers (remove host and other nginx-specific headers)
      const forwardHeaders = { ...headers };
      delete forwardHeaders.host;
      delete forwardHeaders.connection;
      delete forwardHeaders['content-length'];

      // Build request config
      const config: AxiosRequestConfig = {
        method: method.toLowerCase() as any,
        url: targetUrl,
        headers: forwardHeaders,
        params: query,
        data: body,
        maxRedirects: 5,
        validateStatus: () => true, // Don't throw on any status code
      };

      this.logger.debug(`Proxying ${method} ${originalPath} → ${targetUrl}`);

      // Make the request
      const response = await firstValueFrom(this.httpService.request(config));

      return response;
    } catch (error) {
      this.logger.error(`Proxy error: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Check if a specific path requires authentication
   * Takes into account publicPaths and protectedPaths exceptions
   */
  isPathProtected(fullPath: string, route: RouteConfig): boolean {
    // If route has publicPaths exceptions, check if current path matches
    if (route.protected && route.publicPaths && route.publicPaths.length > 0) {
      for (const publicPath of route.publicPaths) {
        const fullPublicPath = this.normalizePath(`${route.path}${publicPath}`);

        // Exact match
        if (fullPath === fullPublicPath) {
          this.logger.debug(`Path ${fullPath} matched public path ${fullPublicPath} (exact)`);
          return false;
        }

        // Wildcard match (e.g., /api/auth/login/*)
        if (publicPath.endsWith('/*')) {
          const basePublicPath = fullPublicPath.slice(0, -2); // Remove /*
          if (fullPath.startsWith(basePublicPath)) {
            this.logger.debug(`Path ${fullPath} matched public path ${fullPublicPath} (wildcard)`);
            return false;
          }
        }
      }
    }

    // If route has protectedPaths exceptions, check if current path matches
    if (!route.protected && route.protectedPaths && route.protectedPaths.length > 0) {
      for (const protectedPath of route.protectedPaths) {
        const fullProtectedPath = this.normalizePath(`${route.path}${protectedPath}`);

        // Exact match
        if (fullPath === fullProtectedPath) {
          this.logger.debug(`Path ${fullPath} matched protected path ${fullProtectedPath} (exact)`);
          return true;
        }

        // Wildcard match
        if (protectedPath.endsWith('/*')) {
          const baseProtectedPath = fullProtectedPath.slice(0, -2);
          if (fullPath.startsWith(baseProtectedPath)) {
            this.logger.debug(
              `Path ${fullPath} matched protected path ${fullProtectedPath} (wildcard)`,
            );
            return true;
          }
        }
      }
    }

    // Default to route's protected setting
    return route.protected;
  }

  /**
   * Normalize path by removing double slashes and ensuring single slash
   */
  private normalizePath(path: string): string {
    return path.replace(/\/+/g, '/');
  }

  /**
   * Get all registered routes
   */
  getRoutes(): RouteConfig[] {
    return this.routes;
  }

  /**
   * Add a new route dynamically (useful for testing or dynamic configuration)
   */
  addRoute(route: RouteConfig) {
    this.routes.push(route);
    this.logger.log(`Added new route: ${route.path} → ${route.target}`);
  }
}
