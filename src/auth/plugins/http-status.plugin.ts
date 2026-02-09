import { ApolloServerPlugin, GraphQLRequestListener } from '@apollo/server';

/**
 * Plugin to set proper HTTP status codes based on GraphQL errors
 * Ensures 401 is returned for authentication/authorization errors
 */
export class HttpStatusPlugin implements ApolloServerPlugin {
  async requestDidStart(): Promise<GraphQLRequestListener<any>> {
    return {
      async willSendResponse({ response, contextValue }) {
        // Check if there are any errors in the response
        if (response?.body?.kind === 'single' && response.body.singleResult?.errors) {
          const errors = response.body.singleResult.errors;

          // Check for authentication/authorization errors
          const hasAuthError = errors.some((error: any) => {
            const code = error?.extensions?.code;
            return (
              code === 'UNAUTHENTICATED' ||
              code === 'UNAUTHORIZED' ||
              error?.extensions?.status === 401 ||
              error?.message?.includes('Invalid or expired token') ||
              error?.message?.includes('Token has expired') ||
              error?.message?.includes('Invalid token signature') ||
              error?.message?.includes('Authorization required') ||
              error?.message?.includes('Invalid authorization header format')
            );
          });

          if (hasAuthError && contextValue?.res) {
            // Set HTTP status to 401 for authentication errors
            contextValue.res.statusCode = 401;
          }
        }
      },
    };
  }
}
