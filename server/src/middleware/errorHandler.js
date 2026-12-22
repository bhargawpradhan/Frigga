import { AppError } from '../utils/AppError.js';
import { logEvent } from './logger.js';

export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {})
      }
    });
  }

  // MongoDB duplicate key error (e.g., unique email or conflicting booking slots)
  if (err?.code === 11000) {
    const keys = Object.keys(err.keyPattern || {});
    return res.status(409).json({
      error: {
        code: 'CONFLICT',
        message: keys.includes('slots')
          ? 'Selected time window conflicts with an existing active booking.'
          : 'A record with these unique fields already exists.'
      }
    });
  }

  if (err?.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((e) => ({
      path: e.path,
      message: e.message
    }));
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details
      }
    });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({
      error: {
        code: 'INVALID_ID',
        message: `Invalid ${err.path}: ${err.value}`
      }
    });
  }

  if (err?.name === 'JsonWebTokenError' || err?.name === 'TokenExpiredError') {
    return res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid or expired authentication token.'
      }
    });
  }

  logEvent('error', 'unhandled_error', {
    method: req.method,
    path: req.originalUrl,
    error: err?.message,
    stack: err?.stack
  });

  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred.'
    }
  });
}
