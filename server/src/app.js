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
import { Environment } from './models/Environment.js';
import { Booking } from './models/Booking.js';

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

  app.get('/preview/:slug', async (req, res, next) => {
    try {
      const envDoc = await Environment.findOne({ slug: req.params.slug.toLowerCase() }).lean();
      if (!envDoc) {
        return res.status(404).send('<h1>Environment not found</h1>');
      }
      const now = new Date();
      const active = await Booking.findOne({
        environmentId: envDoc._id,
        status: 'active',
        startTime: { $lte: now },
        endTime: { $gt: now }
      })
        .populate('userId', 'name email')
        .lean();

      const escapeHtml = (str = '') =>
        String(str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');

      const statusText = active ? 'BUSY' : 'FREE';
      const holderHtml = active
        ? `<p><strong>Holder:</strong> ${escapeHtml(active.userId?.name || 'Developer')}</p>
           <p><strong>Branch:</strong> <code>${escapeHtml(active.branch)}</code></p>
           <p><strong>Purpose:</strong> ${escapeHtml(active.purpose)}</p>
           <p><strong>Ends (UTC):</strong> ${new Date(active.endTime).toISOString()}</p>`
        : '<p>This environment is currently free and ready for deployment.</p>';

      return res.status(200).type('html').send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(envDoc.name)} — EnvBook Target</title>
</head>
<body style="font-family:system-ui,-apple-system,sans-serif;max-width:640px;margin:48px auto;padding:0 16px;color:#171717;background:#fafafa;">
  <div style="border:1px solid #e5e5e5;border-radius:8px;padding:24px;background:#ffffff;">
    <div style="font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:#525252;">EnvBook Target Preview · ${escapeHtml(envDoc.type)}</div>
    <h1 style="margin:8px 0 4px;font-size:22px;">${escapeHtml(envDoc.name)}</h1>
    <p style="margin:0 0 16px;color:#525252;font-size:14px;">${escapeHtml(envDoc.description || 'Shared engineering environment')}</p>
    <div style="display:inline-block;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:600;background:${active ? '#fef3c7' : '#d1fae5'};color:${active ? '#92400e' : '#065f46'};margin-bottom:16px;">
      Status: ${statusText}${envDoc.isActive ? '' : ' (INACTIVE)'}
    </div>
    <div style="font-size:14px;line-height:1.6;border-top:1px solid #f0f0f0;padding-top:16px;">
      ${holderHtml}
    </div>
  </div>
</body>
</html>`);
    } catch (err) {
      return next(err);
    }
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
