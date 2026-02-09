# Environment Variables Documentation

Complete reference for all environment variables used in the Federation Gateway project.

## 📋 Table of Contents

- [Quick Start](#quick-start)
- [Environment Files](#environment-files)
- [Configuration Reference](#configuration-reference)
  - [Application Settings](#application-settings)
  - [JWT Configuration](#jwt-configuration)
  - [Microservice URLs](#microservice-urls)
  - [CORS Configuration](#cors-configuration)
  - [Logging & Monitoring](#logging--monitoring)
  - [Apollo GraphQL](#apollo-graphql)
  - [Health Checks](#health-checks)
  - [Nginx Configuration](#nginx-configuration)
  - [Docker Configuration](#docker-configuration)
  - [SSL/TLS Configuration](#ssltls-configuration)
- [Examples](#examples)
- [Best Practices](#best-practices)

---

## Quick Start

1. **Development**: Copy `.env.example` to `.env`
   ```bash
   cp .env.example .env
   ```

2. **Production**: Copy `.env.production` and update values
   ```bash
   cp .env.production .env
   # Edit .env with your production values
   ```

3. **Verify Configuration**:
   ```bash
   docker-compose config
   ```

---

## Environment Files

| File | Purpose | Usage |
|------|---------|-------|
| `.env.example` | Template with default development values | Reference for all available variables |
| `.env` | Active development configuration | Used by `docker-compose.yml` (gitignored) |
| `.env.production` | Production template | Used by `docker-compose.prod.yml` |

**Important**: Never commit `.env` files with actual secrets to version control!

---

## Configuration Reference

### Application Settings

#### `NODE_ENV`
- **Description**: Application environment
- **Type**: String
- **Values**: `development`, `production`, `test`
- **Default**: `development`
- **Example**: `NODE_ENV=production`

#### `PORT`
- **Description**: Federation Gateway internal port
- **Type**: Integer
- **Default**: `4000`
- **Example**: `PORT=4000`
- **Note**: Always keep as `4000` for consistency in containers

#### `GATEWAY_PORT`
- **Description**: External gateway port (reference only)
- **Type**: Integer
- **Default**: `8080`
- **Example**: `GATEWAY_PORT=8080`

---

### JWT Configuration

#### `USE_JWKS`
- **Description**: Enable JWKS (JSON Web Key Set) for RSA key verification
- **Type**: Boolean
- **Default**: `true`
- **Example**: `USE_JWKS=true`
- **Note**: Use RSA keys for production, HMAC for development

#### `JWT_SECRET`
- **Description**: Secret key for JWT signing/verification (HMAC algorithm)
- **Type**: String
- **Default**: `your-super-secret-jwt-key-change-in-production`
- **Example**: `JWT_SECRET=mySuperSecretKey123!@#`
- **Required**: Yes (if `USE_JWKS=false`)
- **Security**: 
  - Minimum 32 characters
  - Mix of letters, numbers, special characters
  - Rotate regularly in production

#### `JWT_EXPIRES_IN`
- **Description**: JWT token expiration time
- **Type**: String (Zeit format)
- **Default**: `1h`
- **Examples**: 
  - `15m` (15 minutes)
  - `1h` (1 hour)
  - `7d` (7 days)
  - `30d` (30 days)

#### `JWT_PUBLIC_KEY`
- **Description**: RSA public key for JWT verification (when using JWKS)
- **Type**: String (PEM format)
- **Required**: Yes (if `USE_JWKS=true`)
- **Example**:
  ```bash
  JWT_PUBLIC_KEY='-----BEGIN PUBLIC KEY-----
  MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA...
  -----END PUBLIC KEY-----'
  ```

---

### Microservice URLs

#### `AUTH_SERVICE_URL`
- **Description**: Auth service GraphQL endpoint
- **Type**: URL
- **Default (Dev)**: `http://localhost:3000/graphql`
- **Default (Prod)**: `http://auth-service:3000/graphql`
- **Example**: `AUTH_SERVICE_URL=http://auth-service:3000/graphql`

#### `NOTIFICATION_SERVICE_URL`
- **Description**: Notification service GraphQL endpoint
- **Type**: URL
- **Default (Dev)**: `http://localhost:3002/graphql`
- **Default (Prod)**: `http://notification-service:3002/graphql`

#### `AUTH_REST_SERVICE_URL`
- **Description**: Auth service REST API base URL
- **Type**: URL
- **Default (Dev)**: `http://localhost:3000`
- **Default (Prod)**: `http://auth-service:3000`

#### `MEDIA_SERVICE_URL`
- **Description**: Media service REST API base URL
- **Type**: URL
- **Default (Dev)**: `http://localhost:3001`
- **Default (Prod)**: `http://media-service:3001`

#### Service Port References

- `AUTH_SERVICE_PORT=3000`
- `MEDIA_SERVICE_PORT=3001`
- `NOTIFICATION_SERVICE_PORT=3002`

**Note**: Use `localhost` or `host.docker.internal` for development, container names for production.

---

### CORS Configuration

#### `CORS_ORIGIN`
- **Description**: Comma-separated list of allowed origins
- **Type**: String (comma-separated URLs)
- **Default (Dev)**: `http://localhost:5173,http://localhost:3001,http://localhost:80`
- **Default (Prod)**: `https://yourdomain.com,https://www.yourdomain.com`
- **Example**: 
  ```bash
  CORS_ORIGIN=https://app.example.com,https://admin.example.com
  ```
- **Security**: Only include trusted domains in production

---

### Logging & Monitoring

#### `LOG_LEVEL`
- **Description**: Application logging level
- **Type**: String
- **Values**: `error`, `warn`, `info`, `debug`, `verbose`
- **Default (Dev)**: `debug`
- **Default (Prod)**: `info`
- **Example**: `LOG_LEVEL=info`

---

### Apollo GraphQL

#### `APOLLO_PLAYGROUND`
- **Description**: Enable Apollo GraphQL Playground
- **Type**: Boolean
- **Default (Dev)**: `true`
- **Default (Prod)**: `false`
- **Example**: `APOLLO_PLAYGROUND=false`
- **Security**: Always disable in production

#### `APOLLO_INTROSPECTION`
- **Description**: Enable GraphQL schema introspection
- **Type**: Boolean
- **Default (Dev)**: `true`
- **Default (Prod)**: `false`
- **Example**: `APOLLO_INTROSPECTION=false`
- **Security**: Disable in production to prevent schema discovery

#### `APOLLO_KEY`
- **Description**: Apollo Studio API key for monitoring
- **Type**: String
- **Required**: No (optional for production monitoring)
- **Format**: `service:graph-name:api-key`
- **Example**: `APOLLO_KEY=service:my-graph:AaBbCcDd123456`
- **Get Key**: https://studio.apollographql.com/

#### `APOLLO_GRAPH_REF`
- **Description**: Apollo Studio graph reference
- **Type**: String
- **Format**: `graph-id@variant`
- **Example**: `APOLLO_GRAPH_REF=my-graph@production`

---

### Health Checks

#### `HEALTH_CHECK_TIMEOUT`
- **Description**: Timeout for service health checks (milliseconds)
- **Type**: Integer
- **Default**: `5000`
- **Example**: `HEALTH_CHECK_TIMEOUT=5000`

#### `SCHEMA_POLL_INTERVAL`
- **Description**: GraphQL schema polling interval (milliseconds)
- **Type**: Integer
- **Default**: `10000`
- **Example**: `SCHEMA_POLL_INTERVAL=10000`

#### Docker Health Check Settings

- `HEALTHCHECK_INTERVAL=30` - Health check interval (seconds)
- `HEALTHCHECK_TIMEOUT=10` - Health check timeout (seconds)
- `HEALTHCHECK_START_PERIOD=40` - Grace period before first check (seconds)
- `HEALTHCHECK_RETRIES=3` - Number of retries before marking unhealthy

---

### Nginx Configuration

#### `NGINX_HTTP_PORT`
- **Description**: Nginx HTTP port (host machine)
- **Type**: Integer
- **Default**: `80`
- **Example**: `NGINX_HTTP_PORT=8080`

#### `NGINX_HTTPS_PORT`
- **Description**: Nginx HTTPS port (host machine)
- **Type**: Integer
- **Default**: `443`
- **Example**: `NGINX_HTTPS_PORT=8443`

#### `NGINX_CONFIG_FILE`
- **Description**: Nginx configuration file to use
- **Type**: String
- **Default (Dev)**: `nginx-local.conf`
- **Default (Prod)**: `nginx.conf`
- **Example**: `NGINX_CONFIG_FILE=nginx.conf`

#### `NGINX_IMAGE`
- **Description**: Docker image for Nginx
- **Type**: String
- **Default**: `nginx:alpine`
- **Example**: `NGINX_IMAGE=nginx:1.25-alpine`

---

### Docker Configuration

#### Container Names

- `NGINX_CONTAINER_NAME` - Nginx container name (default: `nginx-api-gateway`)
- `FEDERATION_CONTAINER_NAME` - Gateway container name (default: `federation-gateway`)

#### Image Settings

- `GATEWAY_IMAGE_TAG` - Gateway Docker image tag (default: `latest`)
- `BUILD_TARGET` - Dockerfile build target (`development` or `production`)

#### Network Configuration

- `NETWORK_NAME` - Docker network name (default: `api-gateway-network`)
- `NETWORK_DRIVER` - Docker network driver (default: `bridge`)

#### Volume Configuration

- `NGINX_LOGS_VOLUME` - Nginx logs volume name (default: `nginx-logs`)
- `VOLUME_DRIVER` - Docker volume driver (default: `local`)

#### Restart Policy

- `RESTART_POLICY` - Container restart policy
  - Values: `no`, `always`, `on-failure`, `unless-stopped`
  - Default (Dev): `unless-stopped`
  - Default (Prod): `always`

---

### SSL/TLS Configuration

#### `SSL_CERT_PATH`
- **Description**: Path to SSL certificate file
- **Type**: String (file path)
- **Default**: `./ssl/cert.pem`
- **Example**: `SSL_CERT_PATH=/etc/ssl/certs/fullchain.pem`

#### `SSL_KEY_PATH`
- **Description**: Path to SSL private key file
- **Type**: String (file path)
- **Default**: `./ssl/key.pem`
- **Example**: `SSL_KEY_PATH=/etc/ssl/private/privkey.pem`

#### `SSL_CA_PATH`
- **Description**: Path to SSL CA certificate file
- **Type**: String (file path)
- **Default**: `./ssl/ca.pem`
- **Example**: `SSL_CA_PATH=/etc/ssl/certs/chain.pem`

**Note**: SSL certificates are required for production HTTPS setup.

---

## Examples

### Development Environment

```bash
# .env (Development)
NODE_ENV=development
PORT=4000

USE_JWKS=false
JWT_SECRET=dev-secret-key-12345

AUTH_SERVICE_URL=http://localhost:3000/graphql
NOTIFICATION_SERVICE_URL=http://localhost:3002/graphql
AUTH_REST_SERVICE_URL=http://localhost:3000
MEDIA_SERVICE_URL=http://localhost:3001

CORS_ORIGIN=http://localhost:5173,http://localhost:80

LOG_LEVEL=debug
APOLLO_PLAYGROUND=true
APOLLO_INTROSPECTION=true

NGINX_HTTP_PORT=80
NGINX_CONFIG_FILE=nginx-local.conf

BUILD_TARGET=development
RESTART_POLICY=unless-stopped
```

### Production Environment

```bash
# .env (Production)
NODE_ENV=production
PORT=4000

USE_JWKS=true
JWT_SECRET=STRONG_SECRET_KEY_MIN_32_CHARS_RANDOM
JWT_PUBLIC_KEY='-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8A...
-----END PUBLIC KEY-----'

AUTH_SERVICE_URL=http://auth-service:3000/graphql
NOTIFICATION_SERVICE_URL=http://notification-service:3002/graphql
AUTH_REST_SERVICE_URL=http://auth-service:3000
MEDIA_SERVICE_URL=http://media-service:3001

CORS_ORIGIN=https://app.mycompany.com,https://admin.mycompany.com

LOG_LEVEL=info
APOLLO_PLAYGROUND=false
APOLLO_INTROSPECTION=false
APOLLO_KEY=service:my-graph:abc123def456
APOLLO_GRAPH_REF=my-graph@production

NGINX_HTTP_PORT=80
NGINX_HTTPS_PORT=443
NGINX_CONFIG_FILE=nginx.conf

SSL_CERT_PATH=./ssl/fullchain.pem
SSL_KEY_PATH=./ssl/privkey.pem

BUILD_TARGET=production
RESTART_POLICY=always
```

### Docker Compose with Custom Network

```bash
# .env (Custom Network)
NETWORK_NAME=my-microservices-network
NETWORK_DRIVER=bridge

NGINX_CONTAINER_NAME=my-nginx-gateway
FEDERATION_CONTAINER_NAME=my-federation-gateway

NGINX_LOGS_VOLUME=my-nginx-logs
```

---

## Best Practices

### Security

1. **Never commit sensitive values** - Use `.gitignore` for `.env` files
2. **Use strong secrets** - Minimum 32 characters for `JWT_SECRET`
3. **Rotate secrets regularly** - Change `JWT_SECRET` periodically
4. **Use secrets management** - AWS Secrets Manager, HashiCorp Vault, etc.
5. **Disable introspection** - Set `APOLLO_INTROSPECTION=false` in production
6. **Restrict CORS** - Only allow trusted domains in `CORS_ORIGIN`
7. **Use HTTPS** - Configure SSL certificates for production
8. **Use JWKS** - RSA keys (`USE_JWKS=true`) for production

### Development

1. **Copy from example** - Start with `.env.example`
2. **Use localhost** - Set service URLs to `http://localhost:PORT`
3. **Enable debugging** - Set `LOG_LEVEL=debug`
4. **Enable playground** - Set `APOLLO_PLAYGROUND=true`
5. **Use simple secrets** - Development JWT secrets can be simple

### Production

1. **Use container names** - Set service URLs to `http://service-name:PORT`
2. **Minimize logging** - Set `LOG_LEVEL=info` or `warn`
3. **Disable playground** - Set `APOLLO_PLAYGROUND=false`
4. **Enable monitoring** - Configure `APOLLO_KEY` and `APOLLO_GRAPH_REF`
5. **Use strong secrets** - Generate cryptographically secure secrets
6. **Configure SSL** - Set up proper SSL certificates
7. **Set restart policy** - Use `RESTART_POLICY=always`
8. **Health checks** - Configure appropriate intervals and timeouts

### Docker

1. **Use named networks** - Set `NETWORK_NAME` for clarity
2. **Use named volumes** - Set volume names for persistence
3. **Tag images** - Use `GATEWAY_IMAGE_TAG` for versioning
4. **Build targets** - Use `development` for dev, `production` for prod
5. **Resource limits** - Consider adding memory/CPU limits in docker-compose

### Testing Configuration

```bash
# Validate docker-compose configuration
docker-compose config

# Check for syntax errors
docker-compose -f docker-compose.yml config

# Test with specific env file
docker-compose --env-file .env.production config

# Start with specific profile
docker-compose --profile production up
```

---

## Troubleshooting

### Common Issues

**Problem**: JWT verification fails
- **Solution**: Check `JWT_SECRET` matches between services
- **Solution**: Verify `JWT_PUBLIC_KEY` is correct if using JWKS

**Problem**: Services can't connect
- **Solution**: Use `host.docker.internal` for dev, container names for prod
- **Solution**: Verify services are on same Docker network

**Problem**: CORS errors
- **Solution**: Add client origin to `CORS_ORIGIN`
- **Solution**: Ensure no trailing slashes in URLs

**Problem**: Health checks fail
- **Solution**: Increase `HEALTHCHECK_START_PERIOD` for slow startup
- **Solution**: Check service URLs are correct

**Problem**: SSL errors in production
- **Solution**: Verify SSL certificate paths are correct
- **Solution**: Ensure certificates are valid and not expired

---

## Related Documentation

- [Architecture Documentation](./ARCHITECTURE.md)
- [Gateway Setup Guide](./GATEWAY_SETUP.md)
- [Docker Deployment](../DOCKER.md)
- [Rate Limiting & JWT](./RATE_LIMITING_AND_JWT.md)

---

**Last Updated**: February 9, 2026  
**Version**: 1.0.0
