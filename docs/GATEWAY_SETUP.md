# API Gateway - Complete Setup Guide

This is a comprehensive API Gateway solution combining:
- **Apollo Federation Gateway** (GraphQL Supergraph)
- **Nginx Reverse Proxy** (REST API Gateway)

## 📁 Project Structure

```
gateway/
├── src/                        # Federation Gateway source code
│   ├── auth/                   # Authentication module
│   ├── config/                 # Configuration module
│   ├── health/                 # Health check module
│   └── main.ts                 # Application entry point
├── keys/                       # JWT keys for token verification
├── nginx.conf                  # Production Nginx configuration
├── nginx-local.conf            # Development Nginx configuration
├── docker-compose.yml          # Development Docker setup
├── docker-compose.prod.yml     # Production Docker setup
├── Dockerfile                  # Federation Gateway Docker image
├── .env                        # Environment configuration
├── .env.example                # Environment template
├── .env.production             # Production environment config
└── README.md                   # Main documentation
```

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ (for local development)
- Docker & Docker Compose (for containerized deployment)
- Running microservices (auth, notification, media)

### Local Development (Without Docker)

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env with your service URLs

# 3. Start the Federation Gateway
npm run start:dev

# 4. (Optional) Start Nginx in Docker
docker run -d \
  --name nginx-api-gateway \
  -p 80:80 \
  -v $(pwd)/nginx-local.conf:/etc/nginx/nginx.conf:ro \
  --add-host=host.docker.internal:host-gateway \
  nginx:alpine
```

### Docker Deployment

```bash
# Development mode (with hot-reload)
docker-compose up -d

# Production mode
docker-compose -f docker-compose.prod.yml up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

## 🌐 API Endpoints

Once running, access your services:

### Via Nginx (Port 80)
| Endpoint | Service | Purpose |
|----------|---------|---------|
| `http://localhost/graphql` | Federation Gateway | GraphQL Supergraph |
| `http://localhost/api/auth/*` | Auth Service | Authentication & Users |
| `http://localhost/api/media/*` | Media Service | File Management |
| `http://localhost/api/notifications/*` | Notification Service | Notifications |
| `http://localhost/health` | Federation Gateway | Health Check |

### Direct Federation Gateway (Port 4000)
- `http://localhost:4000/graphql` - GraphQL endpoint
- `http://localhost:4000/health` - Health check

## 🔧 Configuration

### Environment Variables

All configuration is in the root `.env` file:

**Federation Gateway:**
- `PORT` - Federation Gateway port (default: 4000)
- `AUTH_SERVICE_URL` - Auth GraphQL service URL
- `NOTIFICATION_SERVICE_URL` - Notification GraphQL service URL
- `JWT_SECRET` - JWT secret for token verification
- `CORS_ORIGIN` - Allowed CORS origins

**Nginx Gateway:**
- `NGINX_HTTP_PORT` - HTTP port (default: 80)
- `NGINX_HTTPS_PORT` - HTTPS port (default: 443)

**Docker:**
- `NGINX_CONTAINER_NAME` - Nginx container name
- `FEDERATION_CONTAINER_NAME` - Federation container name
- `NETWORK_NAME` - Docker network name

See `.env.example` for all available options.

### Nginx Configuration

Two configuration files are provided:

**`nginx-local.conf`** - Development
- Routes to services on `host.docker.internal`
- For when services run on host machine

**`nginx.conf`** - Production  
- Routes to services by container name
- Includes SSL/HTTPS configuration
- Production-ready settings

## 📦 Available Scripts

```bash
# Development
npm run start:dev          # Start with hot-reload
npm run build             # Build the application
npm run start:prod        # Start production build

# Docker
docker-compose up         # Start all services
docker-compose down       # Stop all services
docker-compose logs -f    # View logs

# Testing
npm run test             # Run unit tests
npm run test:e2e         # Run e2e tests
```

## 🔐 Authentication

The gateway uses JWT authentication with RSA256 signing:

1. Place your public key in `keys/jwtRS256.key.pub`
2. Tokens are verified on all GraphQL requests (except introspection)
3. User context is forwarded to downstream services via headers

**Public endpoints (no auth required):**
- Introspection queries (`__schema`, `__type`)
- Login/Register mutations
- Health check

## 🏥 Health Checks

Both services expose health endpoints:

```bash
# Federation Gateway
curl http://localhost:4000/health

# Via Nginx
curl http://localhost/health
```

Response:
```json
{
  "status": "ok",
  "timestamp": "2026-02-09T12:00:00.000Z",
  "services": {
    "auth": "healthy",
    "notification": "healthy"
  }
}
```

## 🐳 Docker Details

### Networks

- `api-gateway-network` - Main network for all gateway services
- Services can communicate using container names

### Volumes

- `nginx-logs` - Persistent Nginx access/error logs
- Source code volumes for development hot-reload

### Health Checks

Both containers include health checks:
- Federation Gateway: HTTP GET to `/health`
- Nginx: wget to `/health`

## 📝 Development Notes

### Service URLs

**Local Development (non-Docker):**
```env
AUTH_SERVICE_URL=http://localhost:3000/graphql
NOTIFICATION_SERVICE_URL=http://localhost:3002/graphql
```

**Docker Compose:**
```env
AUTH_SERVICE_URL=http://host.docker.internal:3000/graphql
NOTIFICATION_SERVICE_URL=http://host.docker.internal:3002/graphql
```

**Production:**
```env
AUTH_SERVICE_URL=http://auth-service:3000/graphql
NOTIFICATION_SERVICE_URL=http://notification-service:3002/graphql
```

### Hot Reload

In development mode, source code changes trigger automatic restart:
- Federation Gateway: Watches `./src` directory
- Changes reflected without rebuilding container

## 🔒 Security

- JWT tokens required for protected endpoints
- CORS protection configured
- Helmet middleware for security headers
- Rate limiting can be configured in Nginx
- HTTPS ready for production

## 📚 Additional Documentation

- `README.md` - Federation Gateway details
- `DOCKER.md` - Docker deployment guide
- `.env.example` - All configuration options

## 🆘 Troubleshooting

**Gateway can't connect to services:**
- Check service URLs in `.env`
- Verify services are running: `curl http://localhost:3000/health`
- For Docker: Use `host.docker.internal` instead of `localhost`

**Nginx returns 502 Bad Gateway:**
- Ensure Federation Gateway is running on port 4000
- Check Nginx logs: `docker-compose logs nginx-gateway`

**Authentication errors:**
- Verify JWT public key in `keys/jwtRS256.key.pub`
- Check token expiration
- Ensure `USE_JWKS=true` in `.env`

**Port conflicts:**
- Change ports in `.env`:
  - `PORT=4001` for Federation Gateway
  - `NGINX_HTTP_PORT=8080` for Nginx

## 📄 License

MIT
