import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { generalRateLimiter } from './middleware/rateLimiter.js';
import { requestLogger } from './middleware/logger.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import environmentRoutes from './routes/environmentRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';

const allowedOrigins = env.CORS_ORIGIN.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true
    })
  );

  app.use((req, res, next) => {
    req.setTimeout(env.REQUEST_TIMEOUT_MS);
    res.setTimeout(env.REQUEST_TIMEOUT_MS);
    next();
  });

  app.use(express.json({ limit: '100kb' }));
  app.use(requestLogger);
  app.use('/api', generalRateLimiter);

  app.get('/api/health', (_req, res) => {
    const dbState = mongoose.connection.readyState;
    const isConnected = dbState === 1;
    res.status(isConnected ? 200 : 503).json({
      status: isConnected ? 'ok' : 'degraded',
      db: isConnected ? 'connected' : 'disconnected',
      uptimeSeconds: Math.round(process.uptime())
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/environments', environmentRoutes);
  app.use('/api/bookings', bookingRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
