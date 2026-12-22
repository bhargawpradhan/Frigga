import cluster from 'node:cluster';
import os from 'node:os';
import { logEvent } from './middleware/logger.js';

const workerCount = Number(process.env.CLUSTER_WORKERS) || Math.min(4, os.cpus().length);

if (cluster.isPrimary) {
  logEvent('info', 'cluster_primary_started', { pid: process.pid, workers: workerCount });

  for (let i = 0; i < workerCount; i += 1) {
    cluster.fork();
  }

  cluster.on('exit', (worker, code) => {
    logEvent('warn', 'cluster_worker_exited', { pid: worker.process.pid, code });
    if (!worker.exitedAfterDisconnect) {
      cluster.fork();
    }
  });

  const shutdownPrimary = (signal) => {
    logEvent('info', 'cluster_shutdown', { signal });
    for (const id of Object.keys(cluster.workers)) {
      cluster.workers[id]?.process.kill(signal);
    }
  };

  process.on('SIGINT', () => shutdownPrimary('SIGINT'));
  process.on('SIGTERM', () => shutdownPrimary('SIGTERM'));
} else {
  await import('./server.js');
}
