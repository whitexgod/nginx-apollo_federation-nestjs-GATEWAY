import { ApolloServerPlugin, GraphQLRequestListener } from '@apollo/server';
import { GraphQLError } from 'graphql';
import { AuthService } from '../auth.service';

export class AuthPlugin implements ApolloServerPlugin {
  constructor(private readonly authService: AuthService) {}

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

        // Check if this is a public mutation (login, register, or refreshToken)
        const isPublicMutation =
          query.includes('mutation') &&
          (query.includes('adminLogin') ||
            query.includes('adminRegister') ||
            query.includes('superAdminRegister') ||
            query.includes('login') ||
            query.includes('register') ||
            query.includes('refreshToken'));

        if (isPublicMutation) {
          return; // Allow login, register, and refreshToken mutations without authentication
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
