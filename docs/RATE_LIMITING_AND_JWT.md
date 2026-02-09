# Rate Limiting and JWT Validation Setup

This document describes the implementation of rate limiting and JWT validation for REST APIs in the Apollo Federation Gateway.

## 🚀 Overview

The API Gateway now includes:
1. **Enhanced rate limiting** with multiple zones for different API routes (configured in Nginx)
2. **Centralized REST API proxy** in the Federation Gateway
3. **JWT validation** for protected REST API endpoints (handled in Federation Gateway)
4. **Route-based protection** with configurable rules
5. **User context forwarding** to backend microservices

## 📊 Rate Limiting Configuration

### Rate Limiting Zones

The following rate limiting zones are configured in nginx:

| Zone | Rate | Burst | Use Case |
|------|------|-------|----------|
| `graphql_limit` | 50 req/s | 30 | GraphQL endpoint - high limit for complex queries |
| `api_limit` | 100 req/s | 20 | General API endpoints |
| `auth_limit` | 10 req/s | 5 | Auth endpoints - strict to prevent brute force |
| `media_limit` | 30 req/s | 50 | Media upload endpoints - moderate limit |
| `notification_limit` | 20 req/s | 20 | Notification endpoints |

### Connection Limiting

- **Zone**: `addr` (10MB memory)
- **Purpose**: Prevents too many concurrent connections from a single IP address
- **Applied to**: All protected routes

### Rate Limit Response

- **Status Code**: `429 Too Many Requests`
- **Configured via**: `limit_req_status 429`

### How It Works

Rate limiting is based on the client's IP address (`$binary_remote_addr`):

```nginx
# Example: GraphQL endpoint
location /graphql {
    limit_req zone=graphql_limit burst=30 nodelay;
    limit_conn addr 10;
    # ... proxy configuration
}
```

- **rate**: Average requests per second allowed
- **burst**: Maximum number of excess requests that can be queued
- **nodelay**: Process burst requests immediately without delay

## 🔒 JWT Validation for REST APIs

### Architecture

All REST API requests flow through the Federation Gateway which acts as a smart proxy:

```
┌─────────┐      ┌─────────────┐      ┌──────────────────┐      ┌─────────────┐
│ Client  │─────▶│   Nginx     │─────▶│ Federation GW    │─────▶│  Backend    │
│         │      │ /api/*      │      │ (Smart Proxy)    │      │  Service    │
└─────────┘      └─────────────┘      └──────────────────┘      └─────────────┘
                                              │
                                              ├─ 1. Find Route Config
                                              ├─ 2. Check if Protected
                                              ├─ 3. Validate JWT (if needed)
                                              ├─ 4. Add User Headers
                                              └─ 5. Proxy to Service
```

**Flow:**
1. Client sends request to nginx (e.g., `/api/media/upload`)
2. Nginx applies rate limiting and forwards to Federation Gateway
3. Federation Gateway:
   - Matches the route to find configuration
   - Checks if route is protected
   - Validates JWT token if required
   - Extracts user information and adds headers
   - Proxies request to the target microservice
4. Microservice receives request with user context headers

### Protected Endpoints

The following endpoints require JWT authentication:

1. **Media Service**: `/api/media/*`
2. **Notification Service**: `/api/notifications/*`

### Route Configuration

Routes are configured in the Federation Gateway (`src/proxy/proxy.service.ts`):

```typescript
// Example route configurations
{
  path: '/api/auth',
  target: 'http://localhost:3000',
  protected: false,              // Public route
  stripPrefix: '/api/auth'
}

{
  path: '/api/media',
  target: 'http://localhost:3001',
  protected: true,               // Requires JWT
  stripPrefix: '/api/media'
}

{
  path: '/api/admin',
  target: 'http://localhost:3003',
  protected: true,               // Requires JWT + Role
  requiredRole: 'admin',
  stripPrefix: '/api/admin'
}
```

**Configuration Options:**
- `path`: Route prefix to match
- `target`: Target microservice URL
- `protected`: Whether JWT validation is required
- `requiredRole`: Specific role required (optional)
- `stripPrefix`: Prefix to remove before proxying

### Nginx Configuration

Nginx now simply forwards all `/api/*` requests to the Federation Gateway:

```nginx
# All REST API requests go through Federation Gateway
location /api/ {
    limit_req zone=api_limit burst=20 nodelay;
    limit_conn addr 10;
    
    # Proxy to Federation Gateway
    proxy_pass http://federation_gateway/api/;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    # ... other headers
}
```

## 🔧 Implementation Details

### Proxy Module

**File**: `src/proxy/proxy.module.ts`

New module that handles REST API proxying with JWT validation.

### Proxy Service

**File**: `src/proxy/proxy.service.ts`

**Key Methods**:
- `initializeRoutes()`: Configures all API routes
- `findRoute(path)`: Matches incoming request to route config
- `proxyRequest()`: Forwards request to target microservice
- `addRoute()`: Dynamically add new routes

### Proxy Controller

**File**: `src/proxy/proxy.controller.ts`

**Key Features**:
- Handles all `/api/*` requests
- Validates JWT for protected routes
- Checks role-based access
- Forwards user context headers
- Proxies to appropriate microservice

**Headers Set on Success**:
- `X-User-Id`: User's unique identifier
- `X-User-Email`: User's email address
- `X-User-Role`: User's primary role
- `X-User-Roles`: JSON array of all user roles
- `X-User-Privileges`: JSON array of user privileges (if available)
- `X-Workspace-Id`: User's workspace ID (if available)

## 📝 Usage Examples

### Making Authenticated Requests

```bash
# Get JWT token (from auth service)
TOKEN="your-jwt-token"

# Request to protected endpoint
curl -H "Authorization: Bearer $TOKEN" \
  http://localhost/api/media/files

# Request without token (will fail)
curl http://localhost/api/media/files
# Response: 401 Unauthorized
```

### Testing Rate Limiting

```bash
# Send multiple requests quickly
for i in {1..60}; do
  curl -H "Authorization: Bearer $TOKEN" \
    http://localhost/api/notifications/list
done

# After exceeding limit, you'll receive:
# HTTP 429 Too Many Requests
```

### Backend Service Integration

Backend services receive validated user context in headers:

```javascript
// In your backend service
app.get('/files', (req, res) => {
  const userId = req.headers['x-user-id'];
  const userEmail = req.headers['x-user-email'];
  const userRole = req.headers['x-user-role'];
  const userRoles = JSON.parse(req.headers['x-user-roles'] || '[]');
  
  // Use user context for authorization
  if (!userRoles.includes('admin')) {
    return res.status(403).json({ error: 'Admin access required' });
  }
  
  // Process request...
});
```

## 🎯 Route Configuration Summary

### Public Routes (No JWT Required)

- `GET /` - API Gateway info
- `GET /health` - Health check endpoint
- `POST /api/auth/login` - Authentication endpoint
- `POST /api/auth/register` - User registration
- `POST /api/auth/*` - All auth service endpoints

### Protected Routes (JWT Required)

- `POST /graphql` - GraphQL endpoint (validated by Apollo plugin)
- `GET /api/media/*` - Media service endpoints
- `POST /api/media/*` - Media upload endpoints
- `GET /api/notifications/*` - Notification service endpoints
- `POST /api/notifications/*` - Create notifications

## 🚦 Monitoring and Debugging

### Check Rate Limit Status

```bash
# View nginx status
curl http://localhost/nginx_status
```

### View Nginx Logs

```bash
# Access logs
docker-compose logs nginx-gateway | grep "429"

# Error logs
docker-compose logs nginx-gateway | grep "error"
```

### Test Auth Validation

```bash
# Valid token
curl -H "Authorization: Bearer $VALID_TOKEN" \
  http://localhost/api/media/files

# Invalid token
curl -H "Authorization: Bearer invalid_token" \
  http://localhost/api/media/files

# No token
curl http://localhost/api/media/files
```

## ⚙️ Configuration Files

- **Production Nginx**: `nginx.conf`
- **Local Development Nginx**: `nginx-local.conf`
- **Proxy Module**: `src/proxy/proxy.module.ts`
- **Proxy Service**: `src/proxy/proxy.service.ts` (route configurations)
- **Proxy Controller**: `src/proxy/proxy.controller.ts`
- **Auth Service**: `src/auth/auth.service.ts`
- **App Module**: `src/app.module.ts`

## 🔧 Adding New Routes

To add a new REST API route:

1. Edit `src/proxy/proxy.service.ts`
2. Add route configuration in `initializeRoutes()`:

```typescript
this.routes.push({
  path: '/api/your-service',
  target: this.configService.get('YOUR_SERVICE_URL') || 'http://localhost:3004',
  protected: true,  // or false for public routes
  requiredRole: 'admin',  // optional, for role-based access
  stripPrefix: '/api/your-service',
});
```

3. Add environment variable in `.env`:
```
YOUR_SERVICE_URL=http://localhost:3004
```

4. Rebuild and restart:
```bash
npm run build
docker-compose restart federation-gateway
```

## 🔐 Security Best Practices

1. **Always use HTTPS in production** to encrypt JWT tokens in transit
2. **Set appropriate rate limits** based on your application's needs
3. **Monitor rate limit violations** for potential abuse
4. **Use short-lived JWT tokens** (1 hour recommended)
5. **Implement token refresh** mechanism for better UX
6. **Log authentication failures** for security auditing
7. **Use role-based access control** for sensitive endpoints

## 📈 Performance Considerations

1. **Rate limiting is memory-efficient**: Uses shared memory zones
2. **Auth validation caching**: Nginx caches successful auth responses
3. **Subrequest overhead**: Minimal impact due to internal routing
4. **Connection pooling**: Nginx maintains persistent connections to backend

## 🐛 Troubleshooting

### 404 Not Found for API Routes

**Cause**: Route not configured in proxy service

**Solution**: 
```bash
# Check proxy service logs
docker-compose logs federation-gateway | grep "Initialized"

# Should see: "Initialized X proxy routes"
# Add missing route in src/proxy/proxy.service.ts
```

### 502 Bad Gateway

**Cause**: Target microservice is down or unreachable

**Solution**: 
```bash
# Check if target service is running
curl http://localhost:3000/health  # auth service
curl http://localhost:3001/health  # media service
curl http://localhost:3002/health  # notification service

# Check federation gateway logs
docker-compose logs federation-gateway
```

### 401 Unauthorized for Valid Tokens

**Cause**: JWT secret mismatch or expired token

**Solution**:
- Verify `JWT_SECRET` in `.env` matches auth service
- Check token expiration with: `jwt.io`
- Ensure `keys/jwtRS256.key.pub` exists for RSA tokens

### Rate Limiting Too Strict

**Solution**: Adjust rate limits in nginx config:
```nginx
# Increase rate
limit_req_zone $binary_remote_addr zone=api_limit:10m rate=200r/s;

# Increase burst
limit_req zone=api_limit burst=50 nodelay;
```

## 📚 Additional Resources

- [Nginx Rate Limiting](http://nginx.org/en/docs/http/ngx_http_limit_req_module.html)
- [Nginx Auth Request](http://nginx.org/en/docs/http/ngx_http_auth_request_module.html)
- [JWT Best Practices](https://tools.ietf.org/html/rfc8725)
- [Apollo Federation Documentation](https://www.apollographql.com/docs/federation/)

## 🔄 Next Steps

Consider implementing:
- [ ] Redis-based rate limiting for distributed systems
- [ ] IP whitelist/blacklist
- [ ] Custom rate limits per user/role
- [ ] Request throttling based on user tier
- [ ] Advanced monitoring with Prometheus/Grafana
