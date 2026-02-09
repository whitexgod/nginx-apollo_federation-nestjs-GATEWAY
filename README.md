# Federation Gateway

A modern Apollo Federation Gateway built with NestJS that provides a unified GraphQL API (supergraph) by composing multiple microservice subgraphs with built-in JWT authentication and health monitoring.

## 🚀 Features

- **Apollo Federation 2**: Unified GraphQL supergraph from multiple subgraphs with automatic schema composition
- **JWT Authentication**: RSA256/HS256 token validation with global GraphQL guards
- **Health Monitoring**: Built-in health checks for gateway and all subgraph services
- **Production Ready**: Multi-stage Docker builds, comprehensive logging, error handling, and CORS
- **Type Safe**: Full TypeScript implementation with NestJS
- **Developer Experience**: Hot reload in development, Apollo Sandbox, validation pipes
- **Security**: Helmet integration, global exception filters, JWT-based authorization

## 📋 Architecture

```
Client Applications
        ↓
Federation Gateway (Port 4000)
        ├── GraphQL Supergraph (Apollo Federation)
        │   ├── Auth Subgraph (port 3000)
        │   └── Notification Subgraph (port 3002)
        │
        ├── JWT Authentication Layer
        │   ├── RSA256 Public Key Verification
        │   └── HS256 Secret Fallback
        │
        └── Health Monitoring
            └── Subgraph Health Checks
```

## 🛠️ Prerequisites

- **Node.js** >= 20.x
- **npm** >= 9.x
- **Docker** (optional, for containerized deployment)
- **Running Subgraph Services**:
  - Auth microservice on port 3000 (GraphQL)
  - Notification microservice on port 3002 (GraphQL)

## 📦 Installation

```bash
# Clone the repository (if not already done)
git clone <repository-url>
cd federation-gateway

# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Configure your environment variables (see Configuration section)
# Edit .env file with your settings

# Place RSA public key (if using RSA256 JWT)
# Copy jwtRS256.key.pub to keys/jwtRS256.key.pub
```

## ⚙️ Configuration

### Environment Variables

Create a `.env` file based on `.env.example`:

```env
# Server Configuration
PORT=4000
NODE_ENV=development

# JWT Configuration
# Use JWKS for RSA256 verification (recommended for production)
USE_JWKS=true

# Fallback JWT secret for HS256 (if not using RSA)
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRES_IN=1h

# JWT Public Key (for RSA256 verification)
# Place your public key file at: keys/jwtRS256.key.pub
# This should match the public key from your auth service

# Federated GraphQL Subgraph Services
# For local development (non-Docker): use localhost
# For Docker Compose: use service names (auth-service, notification-service)
AUTH_SERVICE_URL=http://localhost:3000/graphql
NOTIFICATION_SERVICE_URL=http://localhost:3002/graphql

# CORS Configuration
# Add all your client application URLs (comma-separated)
CORS_ORIGIN=http://localhost:5173,http://localhost:3001

# Logging
LOG_LEVEL=debug

# Apollo GraphQL Configuration
APOLLO_PLAYGROUND=true
APOLLO_INTROSPECTION=true

# Health Check Configuration
HEALTH_CHECK_TIMEOUT=5000
SCHEMA_POLL_INTERVAL=10000
```

### JWT Authentication Setup

The gateway supports **two JWT verification methods**:

#### **Option 1: RSA256 (Recommended)**

1. Get the public key from your auth service (`jwtRS256.key.pub`)
2. Place it in the `keys/` directory:
   ```bash
   mkdir -p keys
   cp /path/to/jwtRS256.key.pub keys/
   ```
3. The gateway will automatically detect and use the RSA public key
4. Tokens must be signed with RS256 algorithm

#### **Option 2: HS256 (Simple/Development)**

1. Set `JWT_SECRET` in `.env` to match your auth service
2. Ensure the auth service signs tokens with HS256
3. The gateway will use this secret if no RSA key is found

## 🚀 Running the Gateway

### Development Mode (Local)

```bash
# Start in development mode with hot reload
npm run start:dev

# Or with debug mode
npm run start:debug
```

**Important**: Ensure both subgraph services are running before starting the gateway:
- Auth service: `http://localhost:3000/graphql`
- Notification service: `http://localhost:3002/graphql`

The gateway will attempt to compose the supergraph from these services on startup.

### Production Mode (Local)

```bash
# Build the application
npm run build

# Start in production mode
npm run start:prod
```

### Docker Deployment

#### Development with Docker Compose

```bash
# Start the gateway in development mode
docker-compose up -d

# View logs
docker logs federation-gateway -f

# Stop the gateway
docker-compose down
```

The `docker-compose.yml` includes:
- Hot reload support (source code mounted as volume)
- Health checks
- Network configuration for inter-service communication
- Access to host services via `host.docker.internal`

#### Production with Docker

```bash
# Build production image
docker build -t federation-gateway:prod --target production .

# Run production container
docker run -d \
  --name federation-gateway \
  -p 4000:4000 \
  --env-file .env.production \
  federation-gateway:prod

# Or use docker-compose.prod.yml
docker-compose -f docker-compose.prod.yml up -d
```

### Building for Production

The Dockerfile uses multi-stage builds:
- **development**: For local development with hot reload
- **builder**: Compiles TypeScript to JavaScript
- **production**: Optimized production image with only runtime dependencies

```bash
# Build production image
docker build --target production -t federation-gateway:latest .
```

## 📡 API Endpoints

### GraphQL Supergraph

**Endpoint**: `http://localhost:4000/graphql`

Access the Apollo Sandbox (GraphQL Playground) by visiting this URL in your browser.

The unified supergraph provides access to all queries and mutations from:
- **Auth Subgraph**: User authentication, profiles, roles
- **Notification Subgraph**: Notifications, alerts, preferences

**Example Queries**:

```graphql
# Query user profile (requires authentication)
query GetProfile {
  getProfile {
    id
    email
    firstName
    lastName
    roles
  }
}

# Query notifications (requires authentication)
query GetNotifications {
  notifications {
    id
    message
    createdAt
    read
  }
}
```

**Using with cURL**:

```bash
# Without authentication (for public queries)
curl -X POST http://localhost:4000/graphql \
  -H "Content-Type: application/json" \
  -d '{"query":"{ __typename }"}'

# With authentication (for protected queries)
curl -X POST http://localhost:4000/graphql \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{"query":"{ getProfile { id email firstName lastName } }"}'
```

**Using with Apollo Client**:

```typescript
import { ApolloClient, InMemoryCache, createHttpLink } from '@apollo/client';
import { setContext } from '@apollo/client/link/context';

const httpLink = createHttpLink({
  uri: 'http://localhost:4000/graphql',
});

const authLink = setContext((_, { headers }) => {
  const token = localStorage.getItem('token');
  return {
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : '',
    }
  };
});

const client = new ApolloClient({
  link: authLink.concat(httpLink),
  cache: new InMemoryCache(),
});
```

### Health Check Endpoints

#### Overall Health Status

**Endpoint**: `GET http://localhost:4000/health`

Returns the overall health status of the gateway and all subgraph services.

```bash
curl http://localhost:4000/health
```

**Response**:
```json
{
  "status": "healthy",
  "timestamp": "2024-02-08T10:00:00.000Z",
  "services": [
    {
      "name": "users-service",
      "status": "healthy",
      "responseTime": 45
    },
    {
      "name": "products-service",
      "status": "healthy",
      "responseTime": 32
    },
    {
      "name": "orders-service",
      "status": "healthy",
      "responseTime": 28
    }
  ],
  "gateway": {
    "uptime": 12345.67,
    "memory": {
      "rss": 52428800,
      "heapTotal": 20971520,
      "heapUsed": 15728640,
      "external": 1048576
    }
  }
}
```

#### Services Health Only

**Endpoint**: `GET http://localhost:4000/health/services`

Returns only the health status of subgraph services.

```bash
curl http://localhost:4000/health/services
```

## 🔐 Authentication

The gateway implements a **global authentication guard** that automatically validates JWT tokens for all GraphQL requests (unless explicitly marked as `@Public()`).

### Authentication Flow

1. **Client sends request** with JWT token in `Authorization` header
2. **Global GraphQL Auth Guard** intercepts the request
3. **Auth Service** verifies the token (RSA256 or HS256)
4. **Token payload** is extracted and attached to the request context
5. **Subgraphs receive** the authenticated user context via forwarded headers

### JWT Token Verification Methods

#### **RSA256 (Recommended for Production)**

Uses **asymmetric encryption** with public/private key pairs:

✅ **More secure** - Private key never leaves auth service  
✅ **Easy key rotation** - Distribute new public keys without service restarts  
✅ **Industry standard** - OAuth 2.0, OpenID Connect compatible  
✅ **Microservice friendly** - Gateway only needs public key  

**Setup**:
```bash
# Create keys directory
mkdir -p keys

# Copy public key from auth service
cp /path/to/auth-service/keys/jwtRS256.key.pub keys/

# Gateway will automatically detect and use it
```

**Console Output**:
```
✓ RSA public key loaded successfully for JWT verification
```

#### **HS256 (Fallback for Development)**

Uses **symmetric encryption** with a shared secret:

⚠️ **Less secure** - Same secret on all services  
⚠️ **Must sync** - JWT_SECRET must match auth service exactly  
✅ **Simple** - Good for local development  

**Configuration**:
```env
# Used automatically if no RSA key found
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRES_IN=1h
```

**Console Output**:
```
⚠ Public key file not found, will use JWT_SECRET
```

### Expected JWT Token Payload

```typescript
interface JwtPayload {
  userId: string;        // User ID (or 'sub')
  email: string;         // User email
  roles: string[];       // User roles ['USER', 'ADMIN']
  workspaceId?: string;  // Optional workspace ID
  privileges?: string[]; // Optional privileges
  iat: number;           // Issued at timestamp
  exp: number;           // Expiration timestamp
}
```

### Making Authenticated Requests

**GraphQL Query with Authentication**:

```bash
# Get JWT token from auth service first
TOKEN="your-jwt-token-here"

# Make authenticated request
curl -X POST http://localhost:4000/graphql \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "query": "query { getProfile { id email firstName lastName roles } }"
  }'
```

**Using Custom Decorators**:

The gateway provides decorators for accessing authenticated user data:

```typescript
import { CurrentUser } from './auth/decorators/current-user.decorator';
import { Public } from './auth/decorators/public.decorator';

// Protected resolver (default)
@Query(() => User)
async getProfile(@CurrentUser() user: JwtPayload) {
  return user;
}

// Public resolver (no authentication required)
@Public()
@Query(() => String)
async publicData() {
  return 'This is public';
}
```

### Header Forwarding to Subgraphs

The gateway automatically forwards the `Authorization` header to all subgraph services:

```typescript
buildService({ url }) {
  return new RemoteGraphQLDataSource({
    url,
    willSendRequest({ request, context }) {
      // Forward authorization header to subgraphs
      if (context.req?.headers?.authorization) {
        request.http.headers.set('authorization', context.req.headers.authorization);
      }
    },
  });
}
```

This allows subgraphs to access and validate the same JWT token.

## 📝 Generating Superschema

Generate a superschema file for client tooling (GraphQL codegen, Apollo Client, etc.):

```bash
# Using the shell script (checks if services are running)
chmod +x generate-schema.sh
./generate-schema.sh

# Or directly via npm
npm run generate:schema
```

**Output**: Creates `superschema.graphql` in the project root.

**Use Cases**:
- 📝 Generate TypeScript types with GraphQL Code Generator
- 🔍 IDE autocomplete and validation
- 📚 API documentation generation
- 🧪 Testing and mocking

## 🧪 Testing

### Test Gateway Health

```bash
# Check gateway and all services
curl http://localhost:4000/health

# Check only subgraph services
curl http://localhost:4000/health/services
```

### Test GraphQL Endpoint

```bash
# Simple introspection query (public)
curl -X POST http://localhost:4000/graphql \
  -H "Content-Type: application/json" \
  -d '{"query":"{ __typename }"}'

# Expected response:
# {"data":{"__typename":"Query"}}
```

### Test with Authentication

```bash
# Step 1: Get a token from auth service
TOKEN=$(curl -s -X POST http://localhost:3000/graphql \
  -H "Content-Type: application/json" \
  -d '{"query":"mutation { login(email: \"user@example.com\", password: \"password\") { accessToken } }"}' \
  | jq -r '.data.login.accessToken')

# Step 2: Use token to query protected resources
curl -X POST http://localhost:4000/graphql \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"query":"{ getProfile { id email firstName lastName roles } }"}'
```

### Test Schema Composition

```bash
# The gateway should successfully compose schemas from both subgraphs
# Check the startup logs for:
# ✓ Auth Service connected
# ✓ Notification Service connected
# ✓ Supergraph composed successfully
```

## 📊 Monitoring & Logging

### View Application Logs

**Local Development**:
```bash
# Logs are printed to console
npm run start:dev
```

**Docker**:
```bash
# View logs in real-time
docker logs federation-gateway -f

# View last 100 lines
docker logs federation-gateway --tail 100

# View logs with timestamps
docker logs federation-gateway -f --timestamps
```

### Monitor Service Health

```bash
# Check all services health
curl http://localhost:4000/health | jq

# Monitor continuously (every 5 seconds)
watch -n 5 'curl -s http://localhost:4000/health | jq'

# Check specific service status
curl http://localhost:4000/health/services | jq
```

### Key Metrics to Monitor

- **Gateway Uptime**: How long the gateway has been running
- **Memory Usage**: RAM consumption (watch for memory leaks)
- **Service Response Times**: Latency for each subgraph
- **Service Status**: Health of each subgraph (healthy/unhealthy)

## 🏗️ Project Structure

```
federation-gateway/
├── src/
│   ├── auth/                          # Authentication & Authorization
│   │   ├── auth.module.ts             # Auth module configuration
│   │   ├── auth.service.ts            # JWT verification (RSA256/HS256)
│   │   ├── decorators/
│   │   │   ├── current-user.decorator.ts   # Extract user from JWT
│   │   │   ├── public.decorator.ts         # Mark endpoints as public
│   │   │   └── protected.decorator.ts      # Explicit protection
│   │   ├── guards/
│   │   │   ├── graphql-global-auth.guard.ts    # Global GraphQL auth
│   │   │   ├── graphql-jwt-auth.guard.ts       # GraphQL JWT guard
│   │   │   └── jwt-auth.guard.ts               # REST JWT guard
│   │   ├── plugins/
│   │   │   └── auth.plugin.ts         # Apollo auth plugin
│   │   └── strategies/
│   │       └── jwt.strategy.ts        # Passport JWT strategy
│   │
│   ├── config/                        # Configuration Management
│   │   ├── config.module.ts           # Config module
│   │   └── config.service.ts          # Environment variables
│   │
│   ├── health/                        # Health Checks
│   │   ├── health.module.ts
│   │   ├── health.controller.ts       # Health endpoints
│   │   └── health.service.ts          # Service health checks
│   │
│   ├── common/                        # Shared Utilities
│   │   ├── filters/
│   │   │   └── http-exception.filter.ts     # Global error handler
│   │   ├── interceptors/
│   │   │   └── logging.interceptor.ts       # Request/response logging
│   │   └── middleware/
│   │       └── logger.middleware.ts         # HTTP request logger
│   │
│   ├── scripts/                       # Utility Scripts
│   │   └── generate-superschema.ts    # Generate static schema
│   │
│   ├── app.module.ts                  # Root application module
│   └── main.ts                        # Application entry point
│
├── keys/                              # JWT Keys
│   ├── jwtRS256.key                   # Private key (not in gateway)
│   └── jwtRS256.key.pub               # Public key for verification
│
├── .env.example                       # Environment template
├── .env                               # Local environment config
├── .env.production                    # Production environment
├── .env.docker                        # Docker environment
│
├── docker-compose.yml                 # Development Docker setup
├── docker-compose.prod.yml            # Production Docker setup
├── Dockerfile                         # Multi-stage Docker build
├── .dockerignore                      # Docker ignore rules
│
├── generate-schema.sh                 # Superschema generation script
├── package.json                       # Dependencies & scripts
├── tsconfig.json                      # TypeScript configuration
├── nest-cli.json                      # NestJS CLI config
├── eslint.config.mjs                  # ESLint configuration
│
├── DOCKER.md                          # Docker deployment guide
└── README.md                          # This file
```

### Key Components

#### **App Module** (`src/app.module.ts`)
- Configures Apollo Federation Gateway
- Defines subgraph connections (auth, notification)
- Sets up global authentication guard
- Configures GraphQL plugins

#### **Auth Service** (`src/auth/auth.service.ts`)
- Verifies JWT tokens (RSA256 or HS256)
- Loads public key from `keys/jwtRS256.key.pub`
- Falls back to `JWT_SECRET` if no RSA key
- Extracts and validates token payload

#### **Health Service** (`src/health/health.service.ts`)
- Checks subgraph service health
- Monitors response times
- Reports gateway metrics (uptime, memory)

#### **Config Service** (`src/config/config.service.ts`)
- Loads environment variables
- Provides type-safe config access
- Sets default values

## 🔧 Troubleshooting

### Gateway Can't Connect to Subgraphs

**Error**: `Error: Couldn't load service definitions for 'auth' at http://localhost:3000/graphql`

**Solutions**:

1. **Verify subgraph services are running**:
   ```bash
   # Check auth service
   curl -X POST http://localhost:3000/graphql \
     -H "Content-Type: application/json" \
     -d '{"query":"{ __typename }"}'
   
   # Check notification service
   curl -X POST http://localhost:3002/graphql \
     -H "Content-Type: application/json" \
     -d '{"query":"{ __typename }"}'
   ```

2. **Check service URLs in `.env`**:
   ```env
   AUTH_SERVICE_URL=http://localhost:3000/graphql
   NOTIFICATION_SERVICE_URL=http://localhost:3002/graphql
   ```

3. **Docker network issues**:
   - If using Docker, use service names instead of localhost
   - Ensure services are on the same Docker network
   - Use `host.docker.internal` to access host services from container

### Authentication Errors

**Error**: `Unauthorized` or `Invalid token`

**Solutions**:

1. **For RSA256 verification**:
   ```bash
   # Ensure public key exists
   ls -la keys/jwtRS256.key.pub
   
   # Check gateway logs for:
   # ✓ RSA public key loaded successfully
   ```

2. **For HS256 verification**:
   ```env
   # Ensure JWT_SECRET matches auth service
   JWT_SECRET=your-super-secret-jwt-key
   ```

3. **Check token expiration**:
   ```bash
   # Decode JWT to check expiry (use jwt.io or jwt-cli)
   echo "YOUR_TOKEN" | cut -d. -f2 | base64 -d | jq
   ```

4. **Verify token payload structure**:
   - Must include: `userId`, `email`, `roles`
   - Optional: `workspaceId`, `privileges`

### CORS Errors

**Error**: `Access to fetch at 'http://localhost:4000/graphql' from origin 'http://localhost:5173' has been blocked by CORS policy`

**Solution**:

Add your frontend URL to `CORS_ORIGIN` in `.env`:
```env
CORS_ORIGIN=http://localhost:5173,http://localhost:3001,https://your-production-domain.com
```

### Schema Composition Errors

**Error**: `Error composing supergraph`

**Solutions**:

1. **Check subgraph schemas are valid Apollo Federation schemas**:
   - Must use `@apollo/subgraph` decorators
   - Must have proper `@key` directives for entities

2. **Verify schema compatibility**:
   ```bash
   # Use Rover CLI to validate schemas
   rover subgraph check
   ```

### Memory Issues

**Error**: `JavaScript heap out of memory`

**Solutions**:

1. **Increase Node.js memory limit**:
   ```bash
   NODE_OPTIONS="--max-old-space-size=4096" npm run start:prod
   ```

2. **Check for memory leaks**:
   ```bash
   # Monitor memory usage
   curl http://localhost:4000/health | jq '.gateway.memory'
   ```

### Port Already in Use

**Error**: `Port 4000 is already in use`

**Solutions**:

1. **Kill existing process**:
   ```bash
   # Find process using port 4000
   lsof -i :4000
   
   # Kill the process
   kill -9 <PID>
   ```

2. **Use different port**:
   ```env
   PORT=4001
   ```

## 📚 Learn More

### Documentation

- **[Apollo Federation](https://www.apollographql.com/docs/federation/)** - Official Apollo Federation documentation
- **[NestJS](https://docs.nestjs.com/)** - NestJS framework documentation
- **[GraphQL](https://graphql.org/)** - GraphQL specification and guides
- **[JWT.io](https://jwt.io/)** - JWT token debugger and documentation
- **[Docker](https://docs.docker.com/)** - Docker documentation

### Useful Tools

- **[Apollo Sandbox](https://studio.apollographql.com/sandbox)** - GraphQL IDE for testing queries
- **[Postman](https://www.postman.com/)** - API testing tool with GraphQL support
- **[GraphQL Code Generator](https://the-guild.dev/graphql/codegen)** - Generate TypeScript types from schema
- **[Rover CLI](https://www.apollographql.com/docs/rover/)** - Apollo's CLI for managing federated graphs

### Related Projects

This gateway is designed to work with:
- **Auth Microservice** - User authentication and authorization
- **Notification Microservice** - Notification management
- Any Apollo Federation-compatible subgraph service

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines

- Follow TypeScript best practices
- Use ESLint and Prettier for code formatting
- Write meaningful commit messages
- Add tests for new features
- Update documentation as needed

## 📄 License

MIT License - see LICENSE file for details

## 📞 Support

For issues and questions:
- **GitHub Issues**: Report bugs and request features
- **Documentation**: Check this README and DOCKER.md
- **Stack Overflow**: Tag questions with `apollo-federation` and `nestjs`

---

**Built with ❤️ using NestJS and Apollo Federation**
