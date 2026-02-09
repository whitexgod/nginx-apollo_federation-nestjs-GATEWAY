# Granular Route Protection Guide

Complete guide for configuring fine-grained authentication on REST API routes.

## 📋 Table of Contents

- [Overview](#overview)
- [How It Works](#how-it-works)
- [Configuration Options](#configuration-options)
- [Usage Examples](#usage-examples)
- [Pattern Matching](#pattern-matching)
- [Best Practices](#best-practices)
- [Testing](#testing)
- [Troubleshooting](#troubleshooting)

---

## Overview

The Federation Gateway supports **granular route protection**, allowing you to:

✅ Protect entire service routes by default  
✅ Define specific public paths within protected routes  
✅ Define specific protected paths within public routes  
✅ Use wildcard patterns for flexible matching  
✅ Combine with role-based access control (RBAC)  

### Use Cases

**Scenario 1**: Auth service where most endpoints need authentication, but login/register are public
```typescript
// /api/auth/* - protected by default
// /api/auth/login - public exception
// /api/auth/register - public exception
// /api/auth/profile - protected (requires JWT)
```

**Scenario 2**: Public API with specific protected endpoints
```typescript
// /api/public/* - public by default
// /api/public/admin/* - protected exception
// /api/public/data - public
```

---

## How It Works

### Request Flow

```
1. Client makes request to /api/auth/login
   ↓
2. Nginx forwards to Federation Gateway
   ↓
3. ProxyController receives request
   ↓
4. ProxyService.findRoute() matches /api/auth
   ↓
5. ProxyService.isPathProtected() checks:
   - Route is protected: true
   - Path /api/auth/login in publicPaths? YES
   - Result: Path is PUBLIC (no auth required)
   ↓
6. Request proxied to auth-service without JWT validation
```

### Authentication Decision Logic

```typescript
function isPathProtected(fullPath: string, route: RouteConfig): boolean {
  // 1. Check if protected route has public exceptions
  if (route.protected && route.publicPaths) {
    if (fullPath matches any publicPath) {
      return false; // Public exception
    }
  }
  
  // 2. Check if public route has protected exceptions
  if (!route.protected && route.protectedPaths) {
    if (fullPath matches any protectedPath) {
      return true; // Protected exception
    }
  }
  
  // 3. Default to route's protected setting
  return route.protected;
}
```

---

## Configuration Options

### RouteConfig Interface

```typescript
export interface RouteConfig {
  path: string;              // Base path to match (e.g., '/api/auth')
  target: string;            // Target service URL
  protected: boolean;        // Default protection for this route
  requiredRole?: string;     // Optional role requirement
  stripPrefix?: string;      // Prefix to remove before forwarding
  publicPaths?: string[];    // Public exceptions for protected routes
  protectedPaths?: string[]; // Protected exceptions for public routes
}
```

### Field Descriptions

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `path` | string | Yes | Base URL path (e.g., `/api/auth`) |
| `target` | string | Yes | Downstream service URL |
| `protected` | boolean | Yes | Default authentication requirement |
| `requiredRole` | string | No | Required user role (e.g., `admin`) |
| `stripPrefix` | string | No | Prefix to strip before forwarding |
| `publicPaths` | string[] | No | Paths that are public (even if route is protected) |
| `protectedPaths` | string[] | No | Paths that are protected (even if route is public) |

---

## Usage Examples

### Example 1: Auth Service (Protected with Public Exceptions)

**Requirement**: Most auth endpoints need authentication, except login/register.

```typescript
this.routes.push({
  path: '/api/auth',
  target: 'http://localhost:3000',
  protected: true,           // Default: requires JWT
  stripPrefix: '/api/auth',
  publicPaths: [
    '/login',                // POST /api/auth/login
    '/register',             // POST /api/auth/register
    '/refresh-token',        // POST /api/auth/refresh-token
    '/forgot-password',      // POST /api/auth/forgot-password
    '/reset-password',       // POST /api/auth/reset-password
    '/verify-email',         // GET /api/auth/verify-email
    '/ping',                 // GET /api/auth/ping
  ],
});
```

**Result**:
- ✅ `/api/auth/login` → Public (no JWT required)
- ✅ `/api/auth/register` → Public (no JWT required)
- 🔒 `/api/auth/profile` → Protected (JWT required)
- 🔒 `/api/auth/logout` → Protected (JWT required)
- 🔒 `/api/auth/change-password` → Protected (JWT required)

---

### Example 2: Media Service (All Protected)

**Requirement**: All media endpoints require authentication.

```typescript
this.routes.push({
  path: '/api/media',
  target: 'http://localhost:3001',
  protected: true,
  stripPrefix: '/api/media',
  // No publicPaths - everything requires auth
});
```

**Result**:
- 🔒 `/api/media/upload` → Protected
- 🔒 `/api/media/images/123` → Protected
- 🔒 `/api/media/delete/456` → Protected

---

### Example 3: Public API with Protected Sections

**Requirement**: API is public by default, but admin section requires auth.

```typescript
this.routes.push({
  path: '/api/public',
  target: 'http://localhost:3004',
  protected: false,          // Default: public
  stripPrefix: '/api/public',
  protectedPaths: [
    '/admin/*',              // All admin routes require auth
    '/sensitive-data',       // Specific protected endpoint
    '/internal/*',           // All internal routes require auth
  ],
});
```

**Result**:
- ✅ `/api/public/info` → Public
- ✅ `/api/public/docs` → Public
- 🔒 `/api/public/admin/users` → Protected (matches `/admin/*`)
- 🔒 `/api/public/admin/settings` → Protected (matches `/admin/*`)
- 🔒 `/api/public/sensitive-data` → Protected (exact match)
- 🔒 `/api/public/internal/metrics` → Protected (matches `/internal/*`)

---

### Example 4: Role-Based with Public Exceptions

**Requirement**: Admin API requires admin role, except health check.

```typescript
this.routes.push({
  path: '/api/admin',
  target: 'http://localhost:3003',
  protected: true,
  requiredRole: 'admin',     // Must have 'admin' role
  stripPrefix: '/api/admin',
  publicPaths: [
    '/health',               // Public health check
    '/status',               // Public status endpoint
  ],
});
```

**Result**:
- ✅ `/api/admin/health` → Public (no JWT required)
- ✅ `/api/admin/status` → Public (no JWT required)
- 🔒👤 `/api/admin/users` → Protected + Admin role required
- 🔒👤 `/api/admin/settings` → Protected + Admin role required

---

## Pattern Matching

### Exact Match

Matches the path exactly as specified.

```typescript
publicPaths: ['/login', '/register']
```

- ✅ `/api/auth/login` → Matches
- ❌ `/api/auth/login/callback` → Does NOT match
- ❌ `/api/auth/logintest` → Does NOT match

---

### Wildcard Match (`/*`)

Matches the path and all sub-paths.

```typescript
publicPaths: ['/oauth/*']
```

- ✅ `/api/auth/oauth/google` → Matches
- ✅ `/api/auth/oauth/github/callback` → Matches
- ✅ `/api/auth/oauth/` → Matches
- ❌ `/api/auth/oauth` → Does NOT match (no trailing slash or sub-path)

---

### Multiple Patterns

Combine exact and wildcard patterns.

```typescript
publicPaths: [
  '/login',           // Exact
  '/register',        // Exact
  '/oauth/*',         // Wildcard
  '/verify-email',    // Exact
]
```

---

## Best Practices

### 1. Default to Secure (Protected)

Always start with `protected: true` and explicitly list public exceptions.

```typescript
// ✅ Good: Secure by default
{
  protected: true,
  publicPaths: ['/login', '/register']
}

// ❌ Avoid: Open by default
{
  protected: false,
  protectedPaths: ['/profile', '/settings']  // Easy to forget endpoints
}
```

---

### 2. Use Descriptive Comments

Document why each path is public or protected.

```typescript
publicPaths: [
  '/login',           // Users must login without token
  '/register',        // New users don't have token
  '/forgot-password', // Password reset flow
  '/verify-email',    // Email verification via link
  '/ping',            // Health check for monitoring
]
```

---

### 3. Group Related Paths

Use wildcards to group related public endpoints.

```typescript
publicPaths: [
  '/auth/*',          // All OAuth flows
  '/webhooks/*',      // All webhook endpoints
  '/public/*',        // All public data endpoints
]
```

---

### 4. Separate Public and Protected Routes

If you have many public endpoints, consider creating separate route configs.

```typescript
// Public auth endpoints
this.routes.push({
  path: '/api/auth/public',
  target: 'http://localhost:3000',
  protected: false,
  stripPrefix: '/api/auth/public',
});

// Protected auth endpoints
this.routes.push({
  path: '/api/auth/user',
  target: 'http://localhost:3000',
  protected: true,
  stripPrefix: '/api/auth/user',
});
```

---

### 5. Test Edge Cases

Always test:
- Exact path matches
- Paths with trailing slashes
- Paths with query parameters
- Paths with similar names (e.g., `/login` vs `/login-test`)

---

## Testing

### Manual Testing

#### Test Public Path

```bash
# Should succeed without token
curl http://localhost/api/auth/login \
  -X POST \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password123"}'
```

#### Test Protected Path

```bash
# Should fail without token (401 Unauthorized)
curl http://localhost/api/auth/profile

# Should succeed with valid token
curl http://localhost/api/auth/profile \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

#### Test Wildcard Match

```bash
# Should succeed without token (matches /oauth/*)
curl http://localhost/api/auth/oauth/google/callback
```

---

### Automated Testing

Create test cases in your test suite:

```typescript
describe('Granular Route Protection', () => {
  it('should allow public access to /api/auth/login', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'test@test.com', password: 'test' });
    
    expect(response.status).not.toBe(401);
  });

  it('should require auth for /api/auth/profile', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/auth/profile');
    
    expect(response.status).toBe(401);
  });

  it('should allow authenticated access to /api/auth/profile', async () => {
    const token = 'valid-jwt-token';
    const response = await request(app.getHttpServer())
      .get('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`);
    
    expect(response.status).toBe(200);
  });
});
```

---

## Troubleshooting

### Issue 1: Public Path Still Requires Authentication

**Symptom**: Getting 401 on endpoints configured as public.

**Check**:
1. Verify path is correctly specified in `publicPaths`
2. Check for typos (e.g., `/login` vs `/Login`)
3. Ensure path includes leading slash
4. Check logs for path matching debug messages

```typescript
// ❌ Wrong
publicPaths: ['login']  // Missing leading slash

// ✅ Correct
publicPaths: ['/login']
```

**Debug**:
```bash
# Enable debug logging
LOG_LEVEL=debug docker-compose up

# Check logs for:
# "Path /api/auth/login matched public path /api/auth/login (exact)"
```

---

### Issue 2: Wildcard Not Matching

**Symptom**: Paths that should match wildcard still require auth.

**Check**:
1. Ensure wildcard uses `/*` syntax
2. Verify base path is correct
3. Remember: `/oauth/*` matches `/oauth/google` but NOT `/oauth`

```typescript
// ❌ Wrong
publicPaths: ['/oauth*']  // Missing slash

// ✅ Correct
publicPaths: ['/oauth/*']
```

---

### Issue 3: Protected Path in Public Route Not Working

**Symptom**: Path configured in `protectedPaths` doesn't require auth.

**Check**:
1. Route must have `protected: false` to use `protectedPaths`
2. Verify path pattern is correct
3. Check route order (more specific routes should come first)

```typescript
// ✅ Correct usage
{
  protected: false,        // Route is public by default
  protectedPaths: ['/admin/*']  // Exception: admin paths protected
}
```

---

### Issue 4: Route Not Found

**Symptom**: Getting 404 instead of 401.

**Check**:
1. Route `path` matches the request path
2. Routes are sorted by specificity (longer paths first)
3. Verify `stripPrefix` is correct

```bash
# Check registered routes
curl http://localhost:4000/api/routes  # If you add a debug endpoint
```

---

## Advanced Patterns

### Pattern 1: Multiple Public Path Groups

```typescript
publicPaths: [
  // Authentication flows
  '/login',
  '/register',
  '/logout',
  
  // OAuth flows
  '/oauth/*',
  
  // Password reset
  '/forgot-password',
  '/reset-password',
  
  // Email verification
  '/verify-email',
  '/resend-verification',
  
  // Health checks
  '/ping',
  '/health',
]
```

---

### Pattern 2: Combining with Role-Based Access

```typescript
// Admin routes require both auth AND admin role
this.routes.push({
  path: '/api/admin',
  target: 'http://localhost:3003',
  protected: true,
  requiredRole: 'admin',
  stripPrefix: '/api/admin',
  publicPaths: [
    '/health',  // Public health check
  ],
});
```

---

### Pattern 3: Environment-Based Configuration

```typescript
const publicPaths = process.env.NODE_ENV === 'development'
  ? ['/login', '/register', '/test/*']  // Extra test paths in dev
  : ['/login', '/register'];            // Only essential in prod

this.routes.push({
  path: '/api/auth',
  protected: true,
  publicPaths,
});
```

---

## Related Documentation

- [Architecture Documentation](./ARCHITECTURE.md)
- [Authentication & JWT Guide](./RATE_LIMITING_AND_JWT.md)
- [Environment Variables](./ENVIRONMENT_VARIABLES.md)
- [Gateway Setup Guide](./GATEWAY_SETUP.md)

---

**Last Updated**: February 9, 2026  
**Version**: 1.0.0
