import { Injectable } from '@nestjs/common';
import * as dotenv from 'dotenv';
import * as path from 'path';

@Injectable()
export class ConfigService {
  private readonly envConfig: Record<string, string>;

  constructor() {
    // Load .env file
    const envFilePath = path.resolve(process.cwd(), '.env');
    dotenv.config({ path: envFilePath });

    this.envConfig = {
      PORT: process.env.PORT || '4000',
      NODE_ENV: process.env.NODE_ENV || 'development',
      JWT_SECRET: process.env.JWT_SECRET || 'your-super-secret-jwt-key',
      JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '1h',
      AUTH_SERVICE_URL: process.env.AUTH_SERVICE_URL || 'http://localhost:3000/graphql',
      USERS_SERVICE_URL: process.env.USERS_SERVICE_URL || 'http://localhost:3001/graphql',
      PRODUCTS_SERVICE_URL: process.env.PRODUCTS_SERVICE_URL || 'http://localhost:3002/graphql',
      ORDERS_SERVICE_URL: process.env.ORDERS_SERVICE_URL || 'http://localhost:3003',
      NOTIFICATION_SERVICE_URL:
        process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:3002/graphql',
      AUTH_REST_SERVICE_URL: process.env.AUTH_REST_SERVICE_URL || 'http://localhost:3000',
      MEDIA_SERVICE_URL: process.env.MEDIA_SERVICE_URL || 'http://localhost:3001',
      CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:5173',
      LOG_LEVEL: process.env.LOG_LEVEL || 'info',
      APOLLO_PLAYGROUND: process.env.APOLLO_PLAYGROUND || 'true',
      APOLLO_INTROSPECTION: process.env.APOLLO_INTROSPECTION || 'true',
      AUTH_SERVICE_PUBLIC_PATHS:
        process.env.AUTH_SERVICE_PUBLIC_PATHS ||
        '/login,/register,/refresh-token,/forgot-password,/reset-password,/verify-email,/ping',
      MEDIA_SERVICE_PUBLIC_PATHS: process.env.MEDIA_SERVICE_PUBLIC_PATHS || '',
      NOTIFICATION_SERVICE_PUBLIC_PATHS: process.env.NOTIFICATION_SERVICE_PUBLIC_PATHS || '',
      GRAPHQL_PUBLIC_MUTATIONS:
        process.env.GRAPHQL_PUBLIC_MUTATIONS || 'adminLogin,login,register,refreshToken',
    };
  }

  get(key: string): string {
    return this.envConfig[key];
  }

  getNumber(key: string): number {
    return parseInt(this.envConfig[key], 10);
  }

  getBoolean(key: string): boolean {
    return this.envConfig[key] === 'true';
  }

  isProduction(): boolean {
    return this.envConfig.NODE_ENV === 'production';
  }

  isDevelopment(): boolean {
    return this.envConfig.NODE_ENV === 'development';
  }

  /**
   * Get public paths for a service as an array
   * @param serviceKey - The environment variable key (e.g., 'AUTH_SERVICE_PUBLIC_PATHS')
   * @returns Array of public paths
   */
  getPublicPaths(serviceKey: string): string[] {
    const paths = this.get(serviceKey);
    if (!paths || paths.trim() === '') {
      return [];
    }
    return paths.split(',').map((path) => path.trim()).filter((path) => path.length > 0);
  }

  /**
   * Get public GraphQL mutations as an array
   * @returns Array of mutation names
   */
  getPublicMutations(): string[] {
    const mutations = this.get('GRAPHQL_PUBLIC_MUTATIONS');
    if (!mutations || mutations.trim() === '') {
      return [];
    }
    return mutations.split(',').map((mutation) => mutation.trim()).filter((mutation) => mutation.length > 0);
  }
}
