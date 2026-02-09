import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class GraphqlJwtAuthGuard extends AuthGuard('jwt') {
  getRequest(context: ExecutionContext) {
    const ctx = GqlExecutionContext.create(context);
    return ctx.getContext().req;
  }

  handleRequest(err: any, user: any, _info: any, context: ExecutionContext) {
    // Throw error if authentication fails
    if (err || !user) {
      throw new UnauthorizedException('Authentication required');
    }

    // Add user context headers for downstream services
    const ctx = GqlExecutionContext.create(context);
    const request = ctx.getContext().req;

    if (request && user) {
      request.headers['x-user-id'] = user.userId;
      request.headers['x-user-email'] = user.email;

      // Add role as singular value (first role or empty string)
      if (user.roles && user.roles.length > 0) {
        request.headers['x-user-role'] = user.roles[0];
      }

      // Keep roles array for backward compatibility
      request.headers['x-user-roles'] = JSON.stringify(user.roles || []);

      // Add privileges header if available
      if (user.privileges && user.privileges.length > 0) {
        request.headers['x-user-privileges'] = JSON.stringify(user.privileges);
      }

      if (user.workspaceId) {
        request.headers['x-workspace-id'] = user.workspaceId;
      }
    }

    return user;
  }
}
