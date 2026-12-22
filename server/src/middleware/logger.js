import { env } from '../config/env.js';

export function logEvent(level, message, meta = {}) {
  if (env.NODE_ENV === 'test') return;
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...meta
  };
  console.log(JSON.stringify(entry));
}

export function requestLogger(req, res, next) {
  if (!env.LOG_REQUESTS || env.NODE_ENV === 'test') {
    return next();
  }
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    logEvent('info', 'http_request', {
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
      userId: req.user?.id ?? null
    });
  });
  next();
}
