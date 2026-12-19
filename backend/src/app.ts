import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Application } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import apiRoutes from './routes';

const EXPLICIT_ALLOWED_ORIGINS = [
  'https://junglelifesigiriya.com',
  'https://www.junglelifesigiriya.com',
];

export const createApp = (): Application => {
  const app = express();

  // Trust first proxy so req.ip & secure cookies work cleanly behind reverse proxies (e.g. Render)
  app.set('trust proxy', 1);

  // Security headers (allow cross-origin loading of static /uploads images)
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = new Set([
    ...env.corsOrigins.map((origin) => origin.replace(/\/+$/, '')),
    ...EXPLICIT_ALLOWED_ORIGINS,
  ]);

  // Explicit CORS origins with credentials enabled for HttpOnly cookie authentication
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow same-origin / non-browser requests (e.g. curl, health checks)
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`CORS origin not allowed: ${origin}`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  // Parse HttpOnly authentication cookies
  app.use(cookieParser());

  // HTTP request logging
  if (!env.isProd) {
    app.use(morgan('dev'));
  }

  // Body parsing
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Static serving for uploaded images
  app.use(
    '/uploads',
    express.static(env.uploadsDir, {
      maxAge: env.isProd ? '7d' : 0,
      etag: true,
    })
  );

  // REST API routes
  app.use('/api', apiRoutes);

  // 404 & centralized error handler
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
