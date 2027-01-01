import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { AppConfigService } from './core/app-config.service';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });
  const config = app.get(AppConfigService);
  const logger = new Logger('Bootstrap');

  const express = app.getHttpAdapter().getInstance();
  express.disable('x-powered-by');
  // Behind a single reverse proxy / load balancer in production.
  express.set('trust proxy', 1);

  app.use((req: Request & { requestId?: string }, res: Response, next: NextFunction) => {
    const incoming = req.headers['x-request-id'];
    const requestId =
      typeof incoming === 'string' && /^[A-Za-z0-9._-]{1,80}$/.test(incoming) ? incoming : randomUUID();
    req.requestId = requestId;
    res.setHeader('x-request-id', requestId);
    next();
  });

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      strictTransportSecurity: config.isProduction
        ? { maxAge: 63072000, includeSubDomains: true, preload: true }
        : false,
    }),
  );
  app.use(compression());
  app.use(cookieParser());

  app.enableCors({
    origin: (origin, callback) => {
      // Native apps and server-to-server calls send no Origin header.
      if (!origin || config.corsOrigins.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-client-platform', 'x-request-id', 'Idempotency-Key'],
    exposedHeaders: ['x-request-id'],
    maxAge: 600,
  });

  // Defence in depth against cross-site form/fetch CSRF: reject unsafe requests
  // that carry an Origin header from anywhere except the configured storefront
  // origins or the same host. Requests without Origin (native apps, server-to-
  // server calls, payment webhooks) still reach the normal CORS/auth checks.
  app.use((req: Request & { requestId?: string }, res: Response, next: NextFunction) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || req.path.startsWith('/api/payments/webhooks/')) {
      next();
      return;
    }
    const origin = req.headers.origin;
    if (!origin) {
      next();
      return;
    }
    const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim();
    const requestHost = forwardedHost || (req.headers.host as string | undefined) || '';
    let sameHost = false;
    try {
      sameHost = Boolean(requestHost) && new URL(origin).host === requestHost;
    } catch {
      sameHost = false;
    }
    if (config.corsOrigins.includes(origin) || sameHost) {
      next();
      return;
    }
    res.status(403).json({
      error: {
        code: 'FORBIDDEN_ORIGIN',
        message: 'Request origin is not allowed.',
        ...(req.requestId ? { requestId: req.requestId } : {}),
      },
    });
  });

  app.setGlobalPrefix('api');
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();

  const port = Number(process.env.PORT ?? config.port);
  await app.listen(port, '0.0.0.0');
  logger.log(`VibeStore API listening on http://localhost:${port}/api (env: ${config.env.NODE_ENV})`);
  logger.log(`AI engine: ${config.aiEnabled ? `openai (${config.env.AI_MODEL})` : 'grounded (no external calls)'}`);
  logger.log(`Payment providers enabled: ${config.env.PAYMENT_PROVIDER.toUpperCase()}`);
}

bootstrap().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('API failed to start:', error);
  process.exit(1);
});
