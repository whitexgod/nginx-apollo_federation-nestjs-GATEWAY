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
    // Auth Service Routes (Public)
    this.routes.push({
      path: '/api/auth',
      target: this.configService.get('AUTH_REST_SERVICE_URL') || 'http://localhost:3000',
      protected: false,
      stripPrefix: '/api/auth',
    });

    // Media Service Routes (Protected)
    this.routes.push({
      path: '/api/media',
      target: this.configService.get('MEDIA_SERVICE_URL') || 'http://localhost:3001',
      protected: true,
      stripPrefix: '/api/media',
    });

    // Notification Service Routes (Protected)
    this.routes.push({
      path: '/api/notifications',
      target: this.configService.get('NOTIFICATION_SERVICE_URL') || 'http://localhost:3002',
      protected: true,
      stripPrefix: '/api/notifications',
    });

    // Add more routes as needed
    // Example with role-based protection:
    // this.routes.push({
    //   path: '/api/admin',
    //   target: 'http://localhost:3003',
    //   protected: true,
    //   requiredRole: 'admin',
    //   stripPrefix: '/api/admin',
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
