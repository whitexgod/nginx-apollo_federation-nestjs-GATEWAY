import { ApolloServerPlugin, GraphQLRequestListener } from '@apollo/server';
import { GraphQLError } from 'graphql';
import { AuthService } from '../auth.service';
import { ConfigService } from '../../config/config.service';

export class AuthPlugin implements ApolloServerPlugin {
  private readonly publicMutations: string[];

  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {
    // Load public mutations from environment configuration
    this.publicMutations = this.configService.getPublicMutations();
  }

  async requestDidStart(): Promise<GraphQLRequestListener<any>> {
    const authService = this.authService; // Capture authService in closure

    return {
      async didResolveOperation({ request, contextValue }) {
        // Check if this is an introspection query - allow without authentication
        const query = request.query || '';
        const operationName = request.operationName;

        const isIntrospectionQuery =
          operationName === 'IntrospectionQuery' ||
          query.includes('IntrospectionQuery') ||
          query.includes('__schema') ||
          query.includes('__type');

        if (isIntrospectionQuery) {
          return; // Allow introspection queries for GraphQL Playground
        }

        // Check if this is a public mutation based on environment configuration
        let isPublicMutation = false;
        if (query.includes('mutation')) {
          // Check if the query contains any of the configured public mutations
          isPublicMutation = this.publicMutations.some((mutation) =>
            query.includes(mutation),
          );
        }

        if (isPublicMutation) {
          return; // Allow configured public mutations without authentication
        }

        // Validate authentication for all other queries
        const req = contextValue.req;
        const authHeader = req?.headers?.authorization;

        if (!authHeader) {
          throw new GraphQLError('Authorization required', {
            extensions: {
              code: 'UNAUTHENTICATED',
              status: 401,
            },
          });
        }

        // Verify token
        const token = authService.extractTokenFromHeader(authHeader);
        if (!token) {
          throw new GraphQLError('Invalid authorization header format', {
            extensions: {
              code: 'UNAUTHENTICATED',
              status: 401,
            },
          });
        }

        try {
          const user = authService.verifyToken(token);
          // Set user on both req and contextValue for accessibility
          req.user = user;
          contextValue.user = user;
        } catch (error) {
          console.error('Token verification error:', error.message);
          throw new GraphQLError('Invalid or expired token', {
            extensions: {
              code: 'UNAUTHENTICATED',
              status: 401,
              originalError: error.message,
            },
          });
        }
      },
    };
  }
}
