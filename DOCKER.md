# Docker Deployment Guide

This guide explains how to run the Federation Gateway using Docker and Docker Compose.

## Prerequisites

- Docker 20.10 or higher
- Docker Compose 2.0 or higher

## Quick Start

### 1. Development Mode

```bash
# Start the gateway in development mode with hot-reload
docker-compose up -d

# View logs
docker-compose logs -f gateway

# Stop the gateway
docker-compose down
```

### 2. Production Mode

```bash
# Start the gateway in production mode
docker-compose -f docker-compose.prod.yml up -d

# View logs
docker-compose -f docker-compose.prod.yml logs -f gateway

# Stop the gateway
docker-compose -f docker-compose.prod.yml down
```

## Environment Configuration

The Docker Compose setup uses the `.env` file for all configuration. The gateway picks up credentials and settings automatically.

### Environment Files

- **`.env`** - Development configuration (used by `docker-compose.yml`)
- **`.env.docker`** - Docker-specific configuration template (use service names instead of localhost)
- **`.env.production`** - Production configuration (used by `docker-compose.prod.yml`)
- **`.env.example`** - Template with all available options

### Key Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Host port to expose gateway | `4000` |
| `NODE_ENV` | Environment mode | `development` |
| `USE_JWKS` | Use JWKS for JWT verification | `true` |
| `JWT_SECRET` | Fallback JWT secret (HS256) | Required if `USE_JWKS=false` |
| `JWT_PUBLIC_KEY` | RSA public key for JWT verification | Required if `USE_JWKS=true` |
| `AUTH_SERVICE_URL` | Auth service GraphQL endpoint | `http://localhost:3000/graphql` |
| `NOTIFICATION_SERVICE_URL` | Notification service endpoint | `http://localhost:3002/graphql` |
| `AUTH_REST_SERVICE_URL` | Auth service REST endpoint | `http://localhost:3000` |
| `MEDIA_SERVICE_URL` | Media service endpoint | `http://localhost:3001` |
| `CORS_ORIGIN` | Allowed CORS origins (comma-separated) | `http://localhost:5173,http://localhost:3001` |
| `LOG_LEVEL` | Logging level | `debug` |
| `APOLLO_PLAYGROUND` | Enable GraphQL Playground | `true` |
| `APOLLO_INTROSPECTION` | Enable GraphQL introspection | `true` |

## Connecting to Backend Services

### Option 1: Backend Services on Host Machine

If your backend services (auth, media, notification) are running directly on your host machine (not in Docker), use `localhost` in your `.env`:

```env
AUTH_SERVICE_URL=http://localhost:3000/graphql
NOTIFICATION_SERVICE_URL=http://localhost:3002/graphql
AUTH_REST_SERVICE_URL=http://localhost:3000
MEDIA_SERVICE_URL=http://localhost:3001
```

The `docker-compose.yml` includes `extra_hosts` configuration that allows the container to access `localhost` services on the host machine via `host.docker.internal`.

### Option 2: Backend Services in Docker Compose

If you're running backend services in the same Docker Compose network, copy `.env.docker` to `.env` and use service names:

```bash
cp .env.docker .env
```

Then update `docker-compose.yml` to include your backend services (see examples in the file).

Example configuration:
```env
AUTH_SERVICE_URL=http://auth-service:3000/graphql
NOTIFICATION_SERVICE_URL=http://notification-service:3002/graphql
AUTH_REST_SERVICE_URL=http://auth-service:3000
MEDIA_SERVICE_URL=http://media-service:3001
```

## Docker Compose Files

### `docker-compose.yml` - Development

Features:
- Uses `development` target from Dockerfile
- Hot-reload enabled with source code volume mounts
- Exposes port from `.env` file
- Loads all environment variables from `.env`
- Allows connection to host machine services
- Health checks enabled

### `docker-compose.prod.yml` - Production

Features:
- Uses `production` target from Dockerfile
- Optimized build with minimal dependencies
- Read-only volume mounts for security
- Resource limits (512MB memory, 1 CPU)
- Loads environment from `.env.production`
- Always restart policy
- Health checks enabled

## Docker Build Targets

The `Dockerfile` includes three build stages:

1. **development** - Full dependencies with source mounted for hot-reload
2. **builder** - Compiles TypeScript to JavaScript
3. **production** - Minimal runtime with compiled code only

## Common Commands

### Build and Start
```bash
# Development
docker-compose up --build -d

# Production
docker-compose -f docker-compose.prod.yml up --build -d
```

### View Logs
```bash
# Follow logs
docker-compose logs -f gateway

# Last 100 lines
docker-compose logs --tail=100 gateway
```

### Restart Gateway
```bash
docker-compose restart gateway
```

### Execute Commands in Container
```bash
# Access container shell
docker-compose exec gateway sh

# Run npm commands
docker-compose exec gateway npm run build
docker-compose exec gateway npm test
```

### Health Check
```bash
# Check health status
docker-compose ps

# Manual health check
curl http://localhost:4000/health
```

### Clean Up
```bash
# Stop and remove containers
docker-compose down

# Remove containers and volumes
docker-compose down -v

# Remove everything including images
docker-compose down -v --rmi all
```

## Networking

The Docker Compose setup creates a custom bridge network called `federation-network`. All services can communicate with each other using their service names as hostnames.

### Example Network Configuration

```yaml
services:
  gateway:
    networks:
      - federation-network
  
  auth-service:
    networks:
      - federation-network

networks:
  federation-network:
    driver: bridge
```

## Volumes

Development mode mounts the following volumes:

- `./src:/app/src` - Source code for hot-reload
- `./jwks.json:/app/jwks.json` - JWKS configuration
- `./keys:/app/keys` - JWT keys directory
- `/app/node_modules` - Prevent host node_modules from overwriting container modules

Production mode uses read-only mounts for security:

- `./jwks.json:/app/jwks.json:ro`
- `./keys:/app/keys:ro`

## Security Best Practices

1. **Use `.env.production` for production** with strong secrets
2. **Never commit `.env` files** with real credentials
3. **Use JWKS (RSA) for JWT verification** in production
4. **Set `APOLLO_PLAYGROUND=false`** in production
5. **Set `APOLLO_INTROSPECTION=false`** in production
6. **Use read-only volumes** for configuration files
7. **Set resource limits** to prevent resource exhaustion
8. **Run as non-root user** (already configured in Dockerfile)

## Troubleshooting

### Container Won't Start

Check logs:
```bash
docker-compose logs gateway
```

### Can't Connect to Backend Services

1. Verify backend services are running:
   ```bash
   curl http://localhost:3000/health  # Auth service
   curl http://localhost:3001/health  # Media service
   ```

2. Check network connectivity from container:
   ```bash
   docker-compose exec gateway ping host.docker.internal
   ```

### Port Already in Use

Change the port in `.env`:
```env
PORT=4001
```

### Permission Errors

Ensure files are readable by the container:
```bash
chmod +r jwks.json
chmod +r -R keys/
```

## Monitoring

### Health Checks

The gateway includes built-in health checks:

```bash
# Check via Docker
docker inspect --format='{{.State.Health.Status}}' federation-gateway

# Check via HTTP
curl http://localhost:4000/health
```

### Resource Usage

```bash
# View resource usage
docker stats federation-gateway

# View detailed info
docker inspect federation-gateway
```

## CI/CD Integration

### Build Production Image

```bash
docker build --target production -t federation-gateway:latest .
```

### Push to Registry

```bash
# Tag for registry
docker tag federation-gateway:latest your-registry.com/federation-gateway:latest

# Push
docker push your-registry.com/federation-gateway:latest
```

### Deploy to Production

```bash
# Pull latest image
docker pull your-registry.com/federation-gateway:latest

# Start with production config
docker-compose -f docker-compose.prod.yml up -d
```

## Additional Resources

- [Dockerfile Reference](https://docs.docker.com/engine/reference/builder/)
- [Docker Compose Reference](https://docs.docker.com/compose/compose-file/)
- [NestJS Docker Documentation](https://docs.nestjs.com/recipes/docker)
