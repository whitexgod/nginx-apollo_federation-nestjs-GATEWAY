import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import cors from 'cors';
import helmet from 'helmet';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Global exception filter
  app.useGlobalFilters(new AllExceptionsFilter());

  // Global logging interceptor
  app.useGlobalInterceptors(new LoggingInterceptor());

  // Security middleware
  app.use(
    helmet({
      contentSecurityPolicy: process.env.NODE_ENV === 'production',
      crossOriginEmbedderPolicy: false,
    }),
  );

  // CORS configuration
  const corsOrigins = process.env.CORS_ORIGIN?.split(',') || ['http://localhost:5173'];
  app.use(
    cors({
      origin: corsOrigins,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    }),
  );

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  const port = process.env.PORT || 4000;
  await app.listen(port);

  console.log('');
  console.log('🚀 Federation Gateway (GraphQL Supergraph) is running!');
  console.log('═══════════════════════════════════════════════════════');
  console.log(`📡 GraphQL Endpoint:  http://localhost:${port}/graphql`);
  console.log(`📊 Health Check:      http://localhost:${port}/health`);
  console.log('');
  console.log('📦 Federated Subgraphs:');
  console.log(
    `   - Auth Service:         ${process.env.AUTH_SERVICE_URL || 'http://localhost:3000/graphql'}`,
  );
  console.log(
    `   - Notification Service: ${process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:3002/graphql'}`,
  );
  console.log('');
  console.log('ℹ️  REST APIs are served via Nginx (port 80/443)');
  console.log('   - See nginx.conf for REST endpoint configuration');
  console.log('═══════════════════════════════════════════════════════');
  console.log(`🔄 Live reload: Active - Changes will auto-reload`);
  console.log('');
}

bootstrap();
