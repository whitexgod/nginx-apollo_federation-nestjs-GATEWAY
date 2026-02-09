import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloGatewayDriver, ApolloGatewayDriverConfig } from '@nestjs/apollo';
import { IntrospectAndCompose, RemoteGraphQLDataSource } from '@apollo/gateway';
import { APP_GUARD } from '@nestjs/core';
import { ApolloServerPluginLandingPageLocalDefault } from '@apollo/server/plugin/landingPage/default';
import { ConfigModule } from './config/config.module';
import { ConfigService } from './config/config.service';
import { AuthModule } from './auth/auth.module';
import { HealthModule } from './health/health.module';
import { ProxyModule } from './proxy/proxy.module';
import { GraphqlGlobalAuthGuard } from './auth/guards/graphql-global-auth.guard';
import { AuthService } from './auth/auth.service';
import { AuthPlugin } from './auth/plugins/auth.plugin';
import { HttpStatusPlugin } from './auth/plugins/http-status.plugin';

@Module({
  imports: [
    ConfigModule,
    // Apollo Federation Gateway (Supergraph)
    GraphQLModule.forRootAsync<ApolloGatewayDriverConfig>({
      driver: ApolloGatewayDriver,
      imports: [ConfigModule, AuthModule],
      inject: [ConfigService, AuthService],
      useFactory: async (configService: ConfigService, authService: AuthService) => ({
        gateway: {
          supergraphSdl: new IntrospectAndCompose({
            subgraphs: [
              {
                name: 'auth',
                url: configService.get('AUTH_SERVICE_URL') || 'http://localhost:3000/graphql',
              },
              {
                name: 'notification',
                url:
                  configService.get('NOTIFICATION_SERVICE_URL') || 'http://localhost:3002/graphql',
              },
            ],
          }),
          buildService({ url }) {
            return new RemoteGraphQLDataSource({
              url,
              willSendRequest({ request, context }) {
                // Forward authorization header to subgraphs
                if (context.req?.headers?.authorization) {
                  request.http.headers.set('authorization', context.req.headers.authorization);
                }

                // Extract userId from validated user and forward as X-User-Id header
                // This is required by auth-micro-service which expects X-User-Id from API Gateway
                if (context.user?.userId) {
                  request.http.headers.set('x-user-id', context.user.userId);
                } else if (context.req?.user?.userId) {
                  // Fallback to req.user if context.user is not set
                  request.http.headers.set('x-user-id', context.req.user.userId);
                }

                // Forward other useful headers
                if (context.req?.headers?.['x-forwarded-for']) {
                  request.http.headers.set(
                    'x-forwarded-for',
                    context.req.headers['x-forwarded-for'],
                  );
                }

                if (context.req?.headers?.['user-agent']) {
                  request.http.headers.set('user-agent', context.req.headers['user-agent']);
                }
              },
            });
          },
        },
        server: {
          context: ({ req, res }) => {
            // Return context with req, res, and user
            return {
              req,
              res,
              user: req.user, // Expose user from req.user to context.user
            };
          },
          plugins: [
            new AuthPlugin(authService, configService),
            new HttpStatusPlugin(),
            ApolloServerPluginLandingPageLocalDefault(),
          ],
          playground: false, // Disable old playground in favor of Apollo Sandbox
          introspection: true, // Enable introspection for GraphQL Playground/Sandbox
        },
      }),
    }),
    AuthModule,
    HealthModule,
    ProxyModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: GraphqlGlobalAuthGuard,
    },
  ],
})
export class AppModule {}
