import {
  All,
  Controller,
  Req,
  Res,
  HttpStatus,
  Logger,
  UnauthorizedException,
  ForbiddenException,
  BadGatewayException,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ProxyService } from './proxy.service';
import { AuthService } from '../auth/auth.service';

/**
 * REST API Proxy Controller
 *
 * This controller handles all REST API requests and:
 * 1. Determines if the route is protected
 * 2. Validates JWT if required
 * 3. Proxies the request to the appropriate microservice
 * 4. Forwards user context headers to downstream services
 */
@Controller('api')
export class ProxyController {
  private readonly logger = new Logger(ProxyController.name);

  constructor(
    private readonly proxyService: ProxyService,
    private readonly authService: AuthService,
  ) {}

  /**
   * Catch-all handler for all HTTP methods on /api/*
   */
  @All('*')
  async handleRequest(@Req() req: Request, @Res() res: Response) {
    try {
      const originalPath = req.path;
      const method = req.method;

      this.logger.debug(`Incoming ${method} ${originalPath}`);

      // Find matching route
      const route = this.proxyService.findRoute(originalPath);

      if (!route) {
        this.logger.warn(`No route found for ${originalPath}`);
        return res.status(HttpStatus.NOT_FOUND).json({
          statusCode: HttpStatus.NOT_FOUND,
          message: 'Route not found',
          path: originalPath,
        });
      }

      // Check if this specific path requires authentication
      const requiresAuth = this.proxyService.isPathProtected(originalPath, route);

      if (requiresAuth) {
        await this.validateJWT(req, route.requiredRole);
      } else {
        this.logger.debug(`Path ${originalPath} is public, skipping authentication`);
      }

      // Proxy the request
      const response = await this.proxyService.proxyRequest(
        method,
        originalPath,
        route,
        req.headers,
        req.body,
        req.query,
      );

      // Forward response headers
      Object.keys(response.headers).forEach((key) => {
        // Skip certain headers
        if (!['connection', 'transfer-encoding', 'content-encoding'].includes(key.toLowerCase())) {
          res.setHeader(key, response.headers[key]);
        }
      });

      // Send response
      return res.status(response.status).send(response.data);
    } catch (error) {
      this.logger.error(`Error handling request: ${error.message}`, error.stack);

      if (error instanceof UnauthorizedException) {
        return res.status(HttpStatus.UNAUTHORIZED).json({
          statusCode: HttpStatus.UNAUTHORIZED,
          message: error.message,
        });
      }

      if (error instanceof ForbiddenException) {
        return res.status(HttpStatus.FORBIDDEN).json({
          statusCode: HttpStatus.FORBIDDEN,
          message: error.message,
        });
      }

      if (error instanceof BadGatewayException) {
        return res.status(HttpStatus.BAD_GATEWAY).json({
          statusCode: HttpStatus.BAD_GATEWAY,
          message: 'Service temporarily unavailable',
        });
      }

      return res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Validate JWT token and check role if required
   */
  private async validateJWT(req: Request, requiredRole?: string): Promise<void> {
    const authHeader = req.headers.authorization as string;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authorization token is required');
    }

    const token = this.authService.extractTokenFromHeader(authHeader);

    if (!token) {
      throw new UnauthorizedException('Invalid authorization header format');
    }

    try {
      // Verify token
      const user = this.authService.verifyToken(token);

      // Check role if required
      if (requiredRole && !this.authService.hasRole(user, requiredRole)) {
        throw new ForbiddenException(`Access denied. Required role: ${requiredRole}`);
      }

      // Add user context to request headers for downstream services
      req.headers['x-user-id'] = user.userId;
      req.headers['x-user-email'] = user.email;

      if (user.roles && user.roles.length > 0) {
        req.headers['x-user-role'] = user.roles[0];
        req.headers['x-user-roles'] = JSON.stringify(user.roles);
      }

      if (user.workspaceId) {
        req.headers['x-workspace-id'] = user.workspaceId;
      }

      if (user.privileges && user.privileges.length > 0) {
        req.headers['x-user-privileges'] = JSON.stringify(user.privileges);
      }

      // Also attach user to request object
      (req as any).user = user;

      this.logger.debug(`JWT validated for user: ${user.userId}`);
    } catch (error) {
      if (error instanceof ForbiddenException) {
        throw error;
      }
      throw new UnauthorizedException(error.message || 'Invalid or expired token');
    }
  }
}
