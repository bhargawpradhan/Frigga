import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { logEvent } from './middleware/logger.js';

async function start() {
  await connectDB(env.MONGODB_URI);
  logEvent('info', 'db_connected');

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logEvent('info', 'server_listening', { port: env.PORT, env: env.NODE_ENV });
  });

  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    logEvent('info', 'shutdown_started', { signal });

    server.close(async () => {
      await disconnectDB();
      logEvent('info', 'shutdown_complete');
      process.exit(0);
    });

    setTimeout(() => {
      logEvent('error', 'shutdown_forced');
      process.exit(1);
    }, 10000).unref();
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  logEvent('error', 'startup_failed', { error: err.message, stack: err.stack });
  process.exit(1);
});
