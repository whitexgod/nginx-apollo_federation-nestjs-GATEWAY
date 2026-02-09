# System Architecture Documentation

## 📋 Table of Contents

1. [Overview](#overview)
2. [Architecture Diagram](#architecture-diagram)
3. [Core Components](#core-components)
4. [Request Flow](#request-flow)
5. [Authentication & Authorization](#authentication--authorization)
6. [Technology Stack](#technology-stack)
7. [Module Structure](#module-structure)
8. [Data Flow Patterns](#data-flow-patterns)
9. [Security Features](#security-features)
10. [Deployment Architecture](#deployment-architecture)
11. [Integration Points](#integration-points)

---

## Overview

The **Federation Gateway** is a unified API Gateway built on **NestJS** and **Apollo Federation** that serves as the single entry point for all client applications. It provides:

- **GraphQL Supergraph**: Apollo Federation Gateway that composes multiple GraphQL subgraphs
- **REST API Proxy**: Intelligent routing and proxying for REST microservices
- **JWT Authentication**: Centralized authentication and authorization
- **Rate Limiting**: Protection via Nginx reverse proxy
- **Health Monitoring**: Comprehensive health checks for all services

### Key Characteristics

- **Protocol Agnostic**: Handles both GraphQL and REST APIs
- **Service-to-Service Communication**: Forwards authentication context to downstream services
- **Scalable**: Designed for horizontal scaling with stateless architecture
- **Production-Ready**: Includes monitoring, logging, error handling, and security features

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                          Client Applications                         │
│                    (Web, Mobile, Third-party Apps)                   │
└────────────────────────────┬────────────────────────────────────────┘
                             │
                             │ HTTP/HTTPS
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    Nginx API Gateway (Port 80/443)                   │
│  ┌───────────────────────────────────────────────────────────────┐  │
│  │  • Rate Limiting (Zone-based)                                 │  │
│  │  • Security Headers (CORS, CSP, XSS Protection)               │  │
│  │  • SSL/TLS Termination                                        │  │
│  │  • Request Routing                                            │  │
│  └───────────────────────────────────────────────────────────────┘  │
└────────────┬────────────────────────────────┬───────────────────────┘
             │                                │
             │ /graphql                       │ /api/*
             │                                │
             ▼                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│              Federation Gateway (NestJS - Port 4000)                 │
│  ┌───────────────────────────────────────────────────────────────┐  │
│  │                   Core Modules                                │  │
│  │  ┌─────────────────┐  ┌──────────────────┐                  │  │
│  │  │  GraphQL Module │  │   Proxy Module   │                  │  │
│  │  │ (Apollo Gateway)│  │  (REST Routing)  │                  │  │
│  │  └────────┬────────┘  └────────┬─────────┘                  │  │
│  │           │                    │                             │  │
│  │           │    ┌───────────────┴──────────────┐             │  │
│  │           │    │      Auth Module             │             │  │
│  │           │    │  • JWT Verification          │             │  │
│  │           │    │  • User Context Extraction   │             │  │
│  │           │    │  • Role/Privilege Validation │             │  │
│  │           │    └──────────────────────────────┘             │  │
│  │           │                                                  │  │
│  │  ┌────────┴────────────────────────────────────────────┐   │  │
│  │  │         Global Middleware & Interceptors            │   │  │
│  │  │  • Exception Filter (Error Handling)                │   │  │
│  │  │  • Logging Interceptor (Request/Response Logging)   │   │  │
│  │  │  • Validation Pipe (Input Validation)               │   │  │
│  │  └─────────────────────────────────────────────────────┘   │  │
│  └───────────────────────────────────────────────────────────────┘  │
└──────┬────────────────────────┬────────────────────────┬────────────┘
       │                        │                        │
       │ GraphQL Federation     │ REST Proxy             │ REST Proxy
       │                        │                        │
       ▼                        ▼                        ▼
┌──────────────┐     ┌──────────────────┐    ┌─────────────────────┐
│Auth Service  │     │  Media Service   │    │ Notification Service│
│ (Port 3000)  │     │  (Port 3001)     │    │   (Port 3002)       │
│              │     │                  │    │                     │
│ • GraphQL    │     │ • REST API       │    │ • GraphQL           │
│ • REST API   │     │ • File Upload    │    │ • REST API          │
└──────────────┘     └──────────────────┘    └─────────────────────┘
```

---

## Core Components

### 1. **Nginx API Gateway**

**Purpose**: Entry point for all external requests with rate limiting and security

**Responsibilities**:
- **Rate Limiting**: Zone-based limits for different endpoints
  - GraphQL: 50 req/s with burst of 30
  - Auth: 10 req/s (brute force protection)
  - Media: 30 req/s
  - General API: 100 req/s
- **Security Headers**: CSP, CORS, XSS protection, frame options
- **SSL/TLS Termination**: HTTPS support (production)
- **Request Routing**: Routes to Federation Gateway
- **Static Content**: Can serve static assets if needed

**Configuration**: `nginx.conf` (production), `nginx-local.conf` (development)

---

### 2. **Federation Gateway (NestJS)**

**Purpose**: Unified GraphQL supergraph and REST proxy orchestration

**Key Modules**:

#### a) **GraphQL Module (Apollo Gateway)**
- **Subgraph Composition**: Uses `IntrospectAndCompose` to federate multiple GraphQL services
- **Context Propagation**: Forwards authentication headers and user context
- **Schema Stitching**: Combines subgraph schemas into a unified supergraph
- **Plugins**:
  - `AuthPlugin`: JWT validation for GraphQL requests
  - `HttpStatusPlugin`: Maps GraphQL errors to appropriate HTTP status codes
  - `ApolloServerPluginLandingPageLocalDefault`: Interactive GraphQL playground

**Current Subgraphs**:
- Auth Service (`auth`)
- Notification Service (`notification`)

#### b) **Proxy Module**
- **Dynamic Routing**: Route configuration based on path prefixes
- **JWT Validation**: Validates tokens for protected routes
- **Header Forwarding**: Propagates user context to downstream services
- **Service Registry**:
  - `/api/auth` → Auth Service (public)
  - `/api/media` → Media Service (protected)
  - `/api/notifications` → Notification Service (protected)

#### c) **Auth Module**
- **JWT Strategy**: Passport JWT strategy for token validation
- **Token Verification**: Supports both RSA (JWKS) and HMAC (JWT_SECRET)
- **Guards**:
  - `GraphqlGlobalAuthGuard`: Global authentication for GraphQL
  - `GraphqlJwtAuthGuard`: JWT validation for GraphQL resolvers
  - `JwtAuthGuard`: JWT validation for REST endpoints
- **Decorators**:
  - `@Public()`: Skip authentication
  - `@Protected()`: Require authentication
  - `@CurrentUser()`: Extract user from request context

#### d) **Config Module**
- **Environment Management**: Loads and manages environment variables
- **Service URLs**: Configures all downstream service endpoints
- **Feature Flags**: Apollo playground, introspection settings

#### e) **Health Module**
- **Service Monitoring**: Health checks for all downstream services
- **Response Time Tracking**: Monitors service latency
- **Gateway Metrics**: Memory usage, uptime tracking
- **Endpoints**:
  - `/health`: Gateway health with all service statuses
  - Individual service health checks (GraphQL and REST)

---

### 3. **Microservices (Downstream)**

#### Auth Service (Port 3000)
- **GraphQL API**: User authentication, authorization
- **REST API**: Login, register, token refresh
- **Federated Schema**: Provides User type to supergraph

#### Media Service (Port 3001)
- **REST API**: File upload, image processing, storage
- **Protected Routes**: Requires valid JWT token

#### Notification Service (Port 3002)
- **GraphQL API**: Real-time notifications, subscriptions
- **REST API**: Notification management
- **Federated Schema**: Provides Notification type to supergraph

---

## Request Flow

### GraphQL Request Flow

```
1. Client → Nginx (Port 80/443)
   ├─ Rate limiting check (50 req/s)
   └─ Forward to /graphql

2. Nginx → Federation Gateway (Port 4000)
   └─ POST /graphql with Authorization header

3. Federation Gateway
   ├─ AuthPlugin validates JWT
   │  ├─ Extract token from Authorization: Bearer <token>
   │  ├─ Verify signature (RSA or HMAC)
   │  └─ Extract user context (userId, roles, privileges)
   │
   ├─ Context Building
   │  ├─ Attach user to context.user
   │  └─ Attach req/res to context
   │
   ├─ Query Planning
   │  └─ Determine which subgraphs to query
   │
   └─ Subgraph Requests
      ├─ Forward Authorization header
      ├─ Add X-User-Id header
      ├─ Add X-Forwarded-For, User-Agent
      └─ Execute queries in parallel

4. Subgraphs (Auth, Notification)
   ├─ Receive request with context headers
   ├─ Process query
   └─ Return response

5. Federation Gateway
   ├─ Merge subgraph responses
   ├─ HttpStatusPlugin sets HTTP status
   └─ Return unified response

6. Client receives response
```

### REST API Request Flow

```
1. Client → Nginx (Port 80/443)
   ├─ Rate limiting check (zone-based)
   └─ Forward to /api/*

2. Nginx → Federation Gateway (Port 4000)
   └─ ANY /api/* with Authorization header

3. Federation Gateway - Proxy Controller
   ├─ ProxyService.findRoute(path)
   │  └─ Match path to route configuration
   │
   ├─ Check if route is protected
   │  └─ If protected:
   │     ├─ Extract JWT from Authorization header
   │     ├─ Verify token (AuthService)
   │     ├─ Check required role (if specified)
   │     └─ Add user context headers:
   │        ├─ X-User-Id
   │        ├─ X-User-Email
   │        ├─ X-User-Role
   │        ├─ X-User-Roles (JSON array)
   │        ├─ X-Workspace-Id
   │        └─ X-User-Privileges (JSON array)
   │
   └─ ProxyService.proxyRequest()
      ├─ Build target URL (strip prefix if configured)
      ├─ Forward headers (remove host, connection, content-length)
      ├─ Forward query params and body
      └─ Execute HTTP request to target service

4. Target Service (Auth/Media/Notification)
   ├─ Receive request with user context headers
   ├─ Process request
   └─ Return response

5. Federation Gateway
   ├─ Forward response headers (skip connection, transfer-encoding)
   └─ Return response with original status code

6. Client receives response
```

---

## Authentication & Authorization

### JWT Token Structure

```json
{
  "userId": "user-uuid",
  "email": "user@example.com",
  "roles": ["user", "admin"],
  "workspaceId": "workspace-uuid",
  "privileges": ["read:users", "write:posts"],
  "iat": 1234567890,
  "exp": 1234571490
}
```

### Token Verification Methods

#### 1. **RSA Public Key (JWKS) - Recommended**
- **Location**: `keys/jwtRS256.key.pub`
- **Algorithm**: RS256
- **Use Case**: Production environments, multiple services
- **Priority**: Checked first if file exists

#### 2. **JWT Secret (HMAC) - Fallback**
- **Environment Variable**: `JWT_SECRET`
- **Algorithm**: HS256
- **Use Case**: Development, single service deployments

### Authentication Flow

```typescript
// 1. Token Extraction
Authorization: Bearer <jwt-token>

// 2. Token Verification
AuthService.verifyToken(token) → JwtPayload

// 3. User Context Propagation
// GraphQL:
context.user = { userId, email, roles, workspaceId, privileges }

// REST:
headers['x-user-id'] = userId
headers['x-user-email'] = email
headers['x-user-roles'] = JSON.stringify(roles)
headers['x-workspace-id'] = workspaceId
headers['x-user-privileges'] = JSON.stringify(privileges)
```

### Public Endpoints

**GraphQL**:
- `login` mutation
- `register` mutation
- `refreshToken` mutation
- `IntrospectionQuery` (for GraphQL Playground)
- `__schema` and `__type` queries

**REST**:
- `/api/auth/*` (all auth endpoints are public)
- `/health` (health check endpoint)

---

## Technology Stack

### Core Framework
- **NestJS**: Progressive Node.js framework with TypeScript
- **Apollo Federation**: GraphQL supergraph composition
- **Express**: HTTP server for REST endpoints

### GraphQL
- **@apollo/gateway**: Apollo Federation Gateway
- **@apollo/subgraph**: Subgraph utilities
- **@nestjs/graphql**: NestJS GraphQL integration
- **graphql**: GraphQL.js core library

### Authentication
- **passport**: Authentication middleware
- **passport-jwt**: JWT authentication strategy
- **jsonwebtoken**: JWT signing and verification
- **jwks-rsa**: JWKS key resolution
- **node-rsa**: RSA key conversion

### HTTP & Networking
- **axios**: HTTP client for service-to-service communication
- **@nestjs/axios**: NestJS Axios integration
- **cors**: Cross-Origin Resource Sharing
- **helmet**: Security headers middleware

### Validation & Transformation
- **class-validator**: DTO validation
- **class-transformer**: Object transformation

### Infrastructure
- **Nginx**: Reverse proxy, load balancer, rate limiting
- **Docker**: Containerization
- **Docker Compose**: Multi-container orchestration

---

## Module Structure

```
src/
├── main.ts                          # Application entry point
├── app.module.ts                    # Root module with GraphQL Federation
│
├── auth/                            # Authentication & Authorization
│   ├── auth.module.ts               # Auth module exports
│   ├── auth.service.ts              # JWT verification logic
│   ├── decorators/
│   │   ├── current-user.decorator.ts    # @CurrentUser() decorator
│   │   ├── protected.decorator.ts       # @Protected() decorator
│   │   └── public.decorator.ts          # @Public() decorator
│   ├── guards/
│   │   ├── graphql-global-auth.guard.ts # Global GraphQL auth guard
│   │   ├── graphql-jwt-auth.guard.ts    # GraphQL JWT guard
│   │   └── jwt-auth.guard.ts            # REST JWT guard
│   ├── plugins/
│   │   ├── auth.plugin.ts               # Apollo auth plugin
│   │   └── http-status.plugin.ts        # HTTP status mapping plugin
│   └── strategies/
│       └── jwt.strategy.ts              # Passport JWT strategy
│
├── config/                          # Configuration Management
│   ├── config.module.ts             # Config module
│   └── config.service.ts            # Environment variable service
│
├── proxy/                           # REST API Proxy
│   ├── proxy.module.ts              # Proxy module
│   ├── proxy.controller.ts          # Catch-all REST controller
│   └── proxy.service.ts             # Route matching & proxying logic
│
├── health/                          # Health Monitoring
│   ├── health.module.ts             # Health module
│   ├── health.controller.ts         # Health check endpoints
│   └── health.service.ts            # Service health checks
│
├── common/                          # Shared Components
│   ├── filters/
│   │   └── http-exception.filter.ts # Global exception handler
│   ├── interceptors/
│   │   └── logging.interceptor.ts   # Request/response logging
│   └── middleware/
│       └── logger.middleware.ts     # HTTP request logger
│
└── scripts/                         # Utility Scripts
    └── generate-superschema.ts      # Generate federated schema
```

---

## Data Flow Patterns

### 1. **Context Propagation Pattern**

The gateway ensures user context flows through all layers:

```
Client Request
    ↓
[Authorization: Bearer token]
    ↓
Gateway: Extract & Verify JWT
    ↓
Gateway Context: { user: JwtPayload }
    ↓
Subgraph Request Headers:
    - authorization: Bearer token
    - x-user-id: userId
    - x-forwarded-for: clientIP
    - user-agent: clientAgent
    ↓
Downstream Service: Read headers for user context
```

### 2. **Error Handling Pattern**

Centralized error handling with custom filters:

```typescript
// Global Exception Filter
@Catch()
export class AllExceptionsFilter {
  catch(exception, host) {
    // Log error
    // Map to appropriate HTTP status
    // Return standardized error response
  }
}

// Response Format
{
  statusCode: 401,
  timestamp: "2026-02-09T14:10:31.000Z",
  path: "/api/protected-resource",
  method: "GET",
  error: "UnauthorizedException",
  message: "Invalid or expired token"
}
```

### 3. **Service Health Pattern**

Multi-tier health checking:

```
1. Gateway Self-Health
   ├─ Uptime
   ├─ Memory usage
   └─ Process metrics

2. Downstream Service Health
   ├─ GraphQL Services: Try /health, fallback to introspection
   ├─ REST Services: GET /health
   ├─ Response time tracking
   └─ Error logging

3. Overall Status
   └─ healthy | degraded (if any service unhealthy)
```

### 4. **Route Configuration Pattern**

Dynamic route registry for REST proxying:

```typescript
interface RouteConfig {
  path: string;              // URL prefix to match
  target: string;            // Downstream service URL
  protected: boolean;        // Requires JWT?
  requiredRole?: string;     // Optional role requirement
  stripPrefix?: string;      // Remove prefix before forwarding
}

// Example
{
  path: '/api/media',
  target: 'http://localhost:3001',
  protected: true,
  stripPrefix: '/api/media'
}

// Request: /api/media/upload/avatar
// Forwarded: http://localhost:3001/upload/avatar
```

---

## Security Features

### 1. **Rate Limiting (Nginx)**

Zone-based rate limiting prevents abuse:

```nginx
# Different limits for different endpoints
limit_req_zone $binary_remote_addr zone=auth_limit:10m rate=10r/s;
limit_req_zone $binary_remote_addr zone=graphql_limit:10m rate=50r/s;
limit_req_zone $binary_remote_addr zone=api_limit:10m rate=100r/s;

# Connection limits per IP
limit_conn_zone $binary_remote_addr zone=addr:10m;
```

### 2. **Security Headers**

Nginx adds comprehensive security headers:

```nginx
add_header X-Frame-Options "SAMEORIGIN" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-XSS-Protection "1; mode=block" always;
add_header Referrer-Policy "no-referrer-when-downgrade" always;
```

### 3. **CORS Configuration**

Controlled cross-origin access:

```typescript
// Configurable origins
cors({
  origin: process.env.CORS_ORIGIN.split(','),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
})
```

### 4. **Helmet Middleware**

Content Security Policy and other protections:

```typescript
helmet({
  contentSecurityPolicy: process.env.NODE_ENV === 'production',
  crossOriginEmbedderPolicy: false
})
```

### 5. **Input Validation**

Global validation pipe with strict settings:

```typescript
new ValidationPipe({
  whitelist: true,           // Strip unknown properties
  transform: true,           // Transform to DTO types
  forbidNonWhitelisted: true // Reject unknown properties
})
```

### 6. **JWT Security**

- **Token Expiration**: Enforced via `exp` claim
- **Signature Verification**: RSA or HMAC validation
- **Secure Storage**: Public keys in `keys/` directory
- **Algorithm Restriction**: Only RS256 or HS256 allowed

---

## Deployment Architecture

### Development Environment

```yaml
# docker-compose.yml
services:
  nginx-gateway:
    - Uses nginx-local.conf
    - Connects to host.docker.internal for services
    - Port 80 exposed
  
  federation-gateway:
    - Hot reload enabled (volume mount src/)
    - Port 4000 exposed
    - Connects to host services (Auth, Media, Notification)
    - Development target in Dockerfile
```

### Production Environment

```yaml
# docker-compose.prod.yml
services:
  nginx-gateway:
    - Uses nginx.conf
    - SSL/TLS certificates mounted
    - Ports 80, 443 exposed
    - Connects to federation-gateway container
  
  federation-gateway:
    - Production build (no volume mounts)
    - Internal port 4000
    - Connects to service containers
    - Production target in Dockerfile
```

### Container Networking

```
api-gateway-network (bridge)
├── nginx-gateway (nginx-api-gateway)
├── federation-gateway (federation-gateway)
└── (External services via host.docker.internal)
```

### Environment Variables

See `.env.example` for complete configuration:

**Essential Variables**:
- `NODE_ENV`: Environment (development/production)
- `PORT`: Gateway port (default: 4000)
- `JWT_SECRET`: HMAC secret for JWT verification
- `USE_JWKS`: Use RSA public key verification (true/false)
- `AUTH_SERVICE_URL`: Auth GraphQL endpoint
- `NOTIFICATION_SERVICE_URL`: Notification GraphQL endpoint
- `CORS_ORIGIN`: Allowed origins (comma-separated)

---

## Integration Points

### Adding a New GraphQL Subgraph

1. **Register in AppModule**:
```typescript
// src/app.module.ts
supergraphSdl: new IntrospectAndCompose({
  subgraphs: [
    { name: 'auth', url: 'http://localhost:3000/graphql' },
    { name: 'notification', url: 'http://localhost:3002/graphql' },
    { name: 'new-service', url: 'http://localhost:3003/graphql' } // ✓ Add here
  ]
})
```

2. **Add environment variable**:
```bash
NEW_SERVICE_URL=http://localhost:3003/graphql
```

3. **Update health checks** (optional):
```typescript
// src/health/health.service.ts
services.push({
  name: 'new-service',
  url: this.configService.get('NEW_SERVICE_URL'),
  type: 'graphql'
});
```

### Adding a New REST Proxy Route

1. **Register in ProxyService**:
```typescript
// src/proxy/proxy.service.ts
private initializeRoutes() {
  this.routes.push({
    path: '/api/new-service',
    target: this.configService.get('NEW_SERVICE_URL') || 'http://localhost:3003',
    protected: true,  // or false for public
    requiredRole: 'admin',  // optional
    stripPrefix: '/api/new-service'
  });
}
```

2. **Add Nginx configuration** (optional for rate limiting):
```nginx
# nginx.conf
limit_req_zone $binary_remote_addr zone=new_service_limit:10m rate=50r/s;

location /api/new-service {
  limit_req zone=new_service_limit burst=10 nodelay;
  proxy_pass http://federation_gateway/api/new-service;
  # ... other proxy settings
}
```

### Client Integration

**GraphQL Client Example**:
```typescript
import { ApolloClient, InMemoryCache, createHttpLink } from '@apollo/client';
import { setContext } from '@apollo/client/link/context';

const httpLink = createHttpLink({
  uri: 'http://localhost:80/graphql', // Via Nginx
});

const authLink = setContext((_, { headers }) => {
  const token = localStorage.getItem('token');
  return {
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : "",
    }
  }
});

const client = new ApolloClient({
  link: authLink.concat(httpLink),
  cache: new InMemoryCache()
});
```

**REST Client Example**:
```typescript
import axios from 'axios';

const apiClient = axios.create({
  baseURL: 'http://localhost:80', // Via Nginx
});

// Add auth interceptor
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Make requests
const response = await apiClient.get('/api/media/images');
const response = await apiClient.post('/api/notifications/send', data);
```

---

## Performance Considerations

### 1. **Connection Pooling**
- Axios HTTP client reuses connections to downstream services
- Nginx maintains persistent connections to Federation Gateway

### 2. **Caching Strategy**
- GraphQL responses can be cached based on operation
- Consider adding Redis for distributed caching
- Static assets served by Nginx with cache headers

### 3. **Horizontal Scaling**
- Gateway is stateless, can scale horizontally
- Nginx load balances across multiple gateway instances
- Session data stored in downstream services

### 4. **Monitoring & Observability**
- Request/response logging via LoggingInterceptor
- Health endpoint for service monitoring
- Consider integrating APM tools (New Relic, DataDog)

---

## Troubleshooting

### Common Issues

**1. Subgraph Connection Failures**
- Check service URLs in `.env`
- Verify services are running: `curl http://localhost:3000/health`
- Check Docker networking: `docker network inspect api-gateway-network`

**2. JWT Verification Errors**
- Ensure public key exists: `ls keys/jwtRS256.key.pub`
- Check JWT_SECRET in `.env`
- Verify token algorithm matches (RS256 vs HS256)

**3. CORS Errors**
- Update `CORS_ORIGIN` in `.env`
- Check Nginx CORS headers in `nginx.conf`
- Verify client origin matches allowed list

**4. Rate Limiting (429 Errors)**
- Adjust Nginx rate limit zones in `nginx.conf`
- Check burst settings for specific endpoints
- Monitor with `/nginx_status` endpoint

---

## Related Documentation

- [Gateway Setup Guide](./GATEWAY_SETUP.md)
- [Rate Limiting & JWT Setup](./RATE_LIMITING_AND_JWT.md)
- [Docker Deployment](../DOCKER.md)
- [Main README](../README.md)

---

**Last Updated**: February 9, 2026  
**Version**: 1.0.0  
**Maintainer**: Development Team
