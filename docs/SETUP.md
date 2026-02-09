# Project Setup Guide

This guide will help you set up and run the Federation Gateway project on your local machine.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Running the Application](#running-the-application)
- [Development Workflow](#development-workflow)
- [Verification](#verification)
- [Troubleshooting](#troubleshooting)
- [Next Steps](#next-steps)

---

## Prerequisites

Before you begin, ensure you have the following installed on your system:

### Required Software

- **Node.js** (v18 or higher recommended)
  - Download from [nodejs.org](https://nodejs.org/)
  - Verify installation: `node --version`

- **npm** (v8 or higher, comes with Node.js)
  - Verify installation: `npm --version`

- **Docker** (for containerized deployment)
  - Download from [docker.com](https://www.docker.com/get-started)
  - Verify installation: `docker --version`

- **Docker Compose** (v2.0 or higher)
  - Usually included with Docker Desktop
  - Verify installation: `docker compose version`

### Optional Tools

- **Git** - For version control
- **Postman** or **Insomnia** - For API testing
- **GraphQL Playground** - Enabled by default in development mode

---

## Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd federation-gateway
```

### 2. Install Dependencies

```bash
npm install
```

This will install all required dependencies listed in `package.json`, including:
- NestJS framework
- Apollo Federation Gateway
- JWT authentication libraries
- GraphQL tools
- And more...

---

## Configuration

### 1. Create Environment File

Copy the example environment file to create your local configuration:

```bash
cp .env.example .env
```

### 2. Configure Environment Variables

Open `.env` in your favorite text editor and configure the following critical settings:

#### **Basic Configuration**

```env
NODE_ENV=development
PORT=4000
GATEWAY_PORT=8080
```

#### **JWT Authentication**

For development, you can use the default values:

```env
USE_JWKS=true
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=1h
```

> **⚠️ Important**: Change `JWT_SECRET` to a strong, unique value in production!

#### **Microservice URLs**

Configure the URLs for your GraphQL subgraph services:

**For Local Development (without Docker):**
```env
AUTH_SERVICE_URL=http://localhost:3000/graphql
NOTIFICATION_SERVICE_URL=http://localhost:3002/graphql
AUTH_REST_SERVICE_URL=http://localhost:3000
MEDIA_SERVICE_URL=http://localhost:3001
```

**For Docker Compose Development:**
```env
AUTH_SERVICE_URL=http://host.docker.internal:3000/graphql
NOTIFICATION_SERVICE_URL=http://host.docker.internal:3002/graphql
AUTH_REST_SERVICE_URL=http://host.docker.internal:3000
MEDIA_SERVICE_URL=http://host.docker.internal:3001
```

**For Docker Compose Production:**
```env
AUTH_SERVICE_URL=http://auth-service:3000/graphql
NOTIFICATION_SERVICE_URL=http://notification-service:3002/graphql
AUTH_REST_SERVICE_URL=http://auth-service:3000
MEDIA_SERVICE_URL=http://media-service:3001
```

#### **CORS Configuration**

Add allowed origins for CORS:

```env
CORS_ORIGIN=http://localhost:5173,http://localhost:3001,http://localhost:80
```

#### **Apollo GraphQL Settings**

For development:

```env
APOLLO_PLAYGROUND=true
APOLLO_INTROSPECTION=true
LOG_LEVEL=debug
```

For production, disable playground and introspection:

```env
APOLLO_PLAYGROUND=false
APOLLO_INTROSPECTION=false
LOG_LEVEL=info
```

### 3. JWT Keys Setup (Optional)

If you're using RSA keys for JWT authentication:

1. Create a `keys/` directory in the project root
2. Place your RSA keys in the directory
3. Update the `JWT_PUBLIC_KEY` in `.env` or use JWKS

For JWKS authentication, ensure `jwks.json` is properly configured in the project root.

---

## Running the Application

### Option 1: Local Development (Without Docker)

**Prerequisites**: Ensure your microservices (auth, media, notification) are running on their respective ports.

#### Start in Development Mode (with hot-reload):

```bash
npm run start:dev
```

#### Start in Production Mode:

```bash
# Build the application first
npm run build

# Run the built application
npm run start:prod
```

The gateway will be available at:
- **GraphQL Endpoint**: `http://localhost:4000/graphql`
- **GraphQL Playground**: `http://localhost:4000/graphql` (in browser)
- **Health Check**: `http://localhost:4000/health`

### Option 2: Docker Compose (Recommended)

#### Development Mode:

```bash
# Start all services
docker compose up

# Or run in detached mode (background)
docker compose up -d

# View logs
docker compose logs -f

# View logs for specific service
docker compose logs -f federation-gateway
```

#### Production Mode:

```bash
# Use the production compose file
docker compose -f docker-compose.prod.yml up -d

# Or set environment variable for production build
BUILD_TARGET=production docker compose up -d
```

#### Stop Services:

```bash
# Stop services
docker compose down

# Stop and remove volumes
docker compose down -v
```

### Option 3: Direct Docker Build

```bash
# Build development image
docker build --target development -t federation-gateway:dev .

# Build production image
docker build --target production -t federation-gateway:prod .

# Run the container
docker run -p 4000:4000 --env-file .env federation-gateway:dev
```

---

## Development Workflow

### Available NPM Scripts

| Command | Description |
|---------|-------------|
| `npm run start` | Start the application |
| `npm run start:dev` | Start with hot-reload (development) |
| `npm run start:debug` | Start with debugging enabled |
| `npm run start:prod` | Start production build |
| `npm run build` | Build the application |
| `npm run format` | Format code with Prettier |
| `npm run lint` | Lint and fix code with ESLint |
| `npm run test` | Run unit tests |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:cov` | Run tests with coverage |
| `npm run test:e2e` | Run end-to-end tests |
| `npm run generate:schema` | Generate GraphQL superschema |

### Code Quality

Before committing code, ensure it passes quality checks:

```bash
# Format code
npm run format

# Lint code
npm run lint

# Run tests
npm run test
```

### Schema Generation

To generate the GraphQL superschema:

```bash
npm run generate:schema
```

This creates a combined schema from all your federated subgraphs.

---

## Verification

### 1. Health Check

Verify the gateway is running:

```bash
curl http://localhost:4000/health
```

Expected response:
```json
{
  "status": "ok",
  "info": {
    "gateway": {
      "status": "up"
    }
  },
  "error": {},
  "details": {
    "gateway": {
      "status": "up"
    }
  }
}
```

### 2. GraphQL Playground

Open your browser and navigate to:
```
http://localhost:4000/graphql
```

Try a simple query:

```graphql
query {
  __schema {
    types {
      name
    }
  }
}
```

### 3. REST API Proxy

Test the REST API proxy through the gateway:

```bash
# Example: Health check through proxy
curl http://localhost:80/health

# Example: Auth service through proxy
curl http://localhost:80/api/auth/status
```

### 4. Check Subgraph Connections

Ensure all subgraph services are reachable:

```bash
# Test auth service
curl http://localhost:3000/graphql

# Test notification service
curl http://localhost:3002/graphql
```

---

## Troubleshooting

### Common Issues

#### 1. **Port Already in Use**

**Error**: `Error: listen EADDRINUSE: address already in use :::4000`

**Solution**:
```bash
# Find process using the port
lsof -i :4000  # macOS/Linux
netstat -ano | findstr :4000  # Windows

# Kill the process or change PORT in .env
```

#### 2. **Subgraph Connection Failed**

**Error**: `Unable to connect to subgraph`

**Solution**:
- Verify subgraph services are running
- Check service URLs in `.env`
- For Docker, ensure you're using correct hostname (`host.docker.internal` for Docker Desktop)
- Check network connectivity: `docker network inspect api-gateway-network`

#### 3. **JWT Verification Failed**

**Error**: `Invalid token` or `Token verification failed`

**Solution**:
- Ensure `JWT_SECRET` matches between gateway and auth service
- Check `USE_JWKS` setting
- Verify `jwks.json` file exists and is valid
- Check JWT token expiration

#### 4. **Docker Build Fails**

**Error**: `npm install` fails in Docker

**Solution**:
```bash
# Clear Docker cache
docker builder prune

# Rebuild without cache
docker compose build --no-cache
```

#### 5. **CORS Errors**

**Error**: `Access-Control-Allow-Origin` errors in browser

**Solution**:
- Add your frontend URL to `CORS_ORIGIN` in `.env`:
  ```env
  CORS_ORIGIN=http://localhost:5173,http://localhost:3000
  ```
- Restart the gateway after changing CORS settings

#### 6. **GraphQL Schema Not Loading**

**Solution**:
```bash
# Regenerate the schema
npm run generate:schema

# Check subgraph health
curl http://localhost:3000/graphql
curl http://localhost:3002/graphql
```

### Debugging Tips

1. **Enable Debug Logging**:
   ```env
   LOG_LEVEL=debug
   ```

2. **Check Docker Logs**:
   ```bash
   docker compose logs -f federation-gateway
   ```

3. **Inspect Container**:
   ```bash
   docker exec -it federation-gateway sh
   ```

4. **Network Issues**:
   ```bash
   # Check if services can reach each other
   docker compose exec federation-gateway ping auth-service
   ```

---

## Next Steps

Now that your Federation Gateway is set up, you can:

1. **Explore the API**
   - Read the [Architecture Documentation](./ARCHITECTURE.md)
   - Review [Environment Variables](./ENVIRONMENT_VARIABLES.md)

2. **Configure Advanced Features**
   - Set up [Rate Limiting and JWT](./RATE_LIMITING_AND_JWT.md)
   - Configure [Granular Route Protection](./GRANULAR_ROUTE_PROTECTION.md)
   - Review [Gateway Setup](./GATEWAY_SETUP.md)

3. **Deploy to Production**
   - Follow the [Docker Deployment Guide](../DOCKER.md)
   - Configure SSL/TLS certificates
   - Set up monitoring with Apollo Studio

4. **Development**
   - Add new GraphQL subgraphs
   - Extend REST API proxy routes
   - Implement custom authentication strategies

5. **Testing**
   - Write unit tests for your resolvers
   - Create E2E tests for your API flows
   - Set up CI/CD pipelines

---

## Additional Resources

- **Project Documentation**: See `/docs` folder
- **Main README**: [README.md](../README.md)
- **Docker Guide**: [DOCKER.md](../DOCKER.md)
- **NestJS Documentation**: https://docs.nestjs.com
- **Apollo Federation**: https://www.apollographql.com/docs/federation
- **GraphQL**: https://graphql.org/learn

---

## Support

If you encounter issues not covered in this guide:

1. Check existing documentation in the `/docs` folder
2. Review the GitHub issues (if applicable)
3. Contact the development team

---

**Happy Coding! 🚀**
