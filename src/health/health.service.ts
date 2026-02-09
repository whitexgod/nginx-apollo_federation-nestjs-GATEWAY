import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '../config/config.service';
import { firstValueFrom } from 'rxjs';

export interface ServiceHealth {
  name: string;
  status: 'healthy' | 'unhealthy';
  responseTime?: number;
  error?: string;
}

@Injectable()
export class HealthService {
  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Check health of all subgraph services
   */
  async checkServices(): Promise<ServiceHealth[]> {
    const services = [
      {
        name: 'auth-service',
        url:
          this.configService.get('AUTH_SERVICE_URL') || 'http://host.docker.internal:3000/graphql',
        healthUrl:
          this.configService.get('AUTH_SERVICE_URL')?.replace('/graphql', '') ||
          'http://host.docker.internal:3000',
        type: 'graphql',
      },
      {
        name: 'notification-service',
        url:
          this.configService.get('NOTIFICATION_SERVICE_URL') ||
          'http://host.docker.internal:3002/graphql',
        healthUrl:
          this.configService.get('NOTIFICATION_SERVICE_URL')?.replace('/graphql', '') ||
          'http://host.docker.internal:3002',
        type: 'graphql',
      },
      {
        name: 'media-service',
        url: this.configService.get('MEDIA_SERVICE_URL') || 'http://host.docker.internal:3001',
        healthUrl:
          this.configService.get('MEDIA_SERVICE_URL') || 'http://host.docker.internal:3001',
        type: 'rest',
      },
    ];

    const healthChecks = services.map((service) =>
      service.type === 'graphql'
        ? this.checkGraphQLService(service.name, service.url, service.healthUrl)
        : this.checkRestService(service.name, service.healthUrl),
    );

    return Promise.all(healthChecks);
  }

  /**
   * Check GraphQL service health using dedicated health endpoint
   */
  private async checkGraphQLService(
    name: string,
    graphqlUrl: string,
    healthUrl: string,
  ): Promise<ServiceHealth> {
    const startTime = Date.now();

    try {
      // First try the dedicated health endpoint
      const response = await firstValueFrom(
        this.httpService.get(`${healthUrl}/health`, {
          timeout: 5000,
        }),
      );

      const responseTime = Date.now() - startTime;

      if (response.status === 200 && response.data) {
        return {
          name,
          status: 'healthy',
          responseTime,
        };
      }

      return {
        name,
        status: 'unhealthy',
        responseTime,
        error: 'Invalid response',
      };
    } catch (error) {
      // Fallback: Try GraphQL introspection query
      try {
        const graphqlResponse = await firstValueFrom(
          this.httpService.post(
            graphqlUrl,
            {
              query: '{ __typename }',
            },
            {
              timeout: 5000,
            },
          ),
        );

        const responseTime = Date.now() - startTime;

        if (graphqlResponse.status === 200 && graphqlResponse.data) {
          return {
            name,
            status: 'healthy',
            responseTime,
          };
        }
      } catch (graphqlError) {
        // Both health and GraphQL checks failed
      }

      return {
        name,
        status: 'unhealthy',
        responseTime: Date.now() - startTime,
        error: error.message,
      };
    }
  }

  /**
   * Check REST service health
   * Supports multiple response formats from different services
   */
  private async checkRestService(name: string, baseUrl: string): Promise<ServiceHealth> {
    const startTime = Date.now();

    try {
      const response = await firstValueFrom(
        this.httpService.get(`${baseUrl}/health`, {
          timeout: 5000,
          validateStatus: (status) => status === 200,
        }),
      );

      const responseTime = Date.now() - startTime;

      // Accept 200 status with any valid JSON response
      if (response.status === 200 && response.data) {
        // Service returned valid data, consider it healthy
        return {
          name,
          status: 'healthy',
          responseTime,
        };
      }

      return {
        name,
        status: 'unhealthy',
        responseTime,
        error: 'Invalid response',
      };
    } catch (error) {
      return {
        name,
        status: 'unhealthy',
        responseTime: Date.now() - startTime,
        error: error.message || 'Connection failed',
      };
    }
  }

  /**
   * Get overall gateway health status
   */
  async getOverallHealth(): Promise<{
    status: string;
    timestamp: string;
    services: ServiceHealth[];
    gateway: {
      uptime: number;
      memory: NodeJS.MemoryUsage;
    };
  }> {
    const services = await this.checkServices();
    const allHealthy = services.every((s) => s.status === 'healthy');

    return {
      status: allHealthy ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      services,
      gateway: {
        uptime: process.uptime(),
        memory: process.memoryUsage(),
      },
    };
  }
}
