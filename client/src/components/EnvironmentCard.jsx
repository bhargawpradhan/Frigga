import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, GitBranch, User as UserIcon } from 'lucide-react';
import { CountdownRing } from './CountdownRing.jsx';
import { formatLocalTime } from '../utils/time.js';

const TYPE_STYLES = {
  staging: 'border-neutral-200 bg-neutral-100 text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300',
  qa: 'border-neutral-200 bg-neutral-100 text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300',
  demo: 'border-neutral-200 bg-neutral-100 text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300'
};

export function EnvironmentCard({ envItem, nowMs, canRelease, onRelease, releasingId }) {
  const isBusy = envItem.status === 'busy' && envItem.currentBooking;
  const booking = envItem.currentBooking;

  return (
    <motion.article
      whileHover={{ y: -2 }}
      transition={{ duration: 0.15, ease: 'easeOut' }}
      className="flex flex-col justify-between rounded-lg border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900"
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                {envItem.name}
              </h2>
              <span
                className={`inline-flex shrink-0 rounded border px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide ${
                  TYPE_STYLES[envItem.type] || TYPE_STYLES.staging
                }`}
              >
                {envItem.type}
              </span>
            </div>
            {envItem.description && (
              <p className="mt-1 line-clamp-2 text-xs text-neutral-600 dark:text-neutral-400">
                {envItem.description}
              </p>
            )}
          </div>

          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${
              isBusy
                ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isBusy ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
              aria-hidden="true"
            />
            {isBusy ? 'Busy' : 'Free'}
          </span>
        </div>

        {isBusy ? (
          <div className="mt-4 rounded-md border border-neutral-100 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950/60">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-neutral-900 dark:text-neutral-100">
                <UserIcon className="h-3.5 w-3.5 shrink-0 text-neutral-500" aria-hidden="true" />
                <span className="truncate">{booking.user?.name || 'Developer'}</span>
              </div>
              <CountdownRing
                startTime={booking.startTime}
                endTime={booking.endTime}
                nowMs={nowMs}
                size={32}
              />
            </div>

            <div className="mt-2 flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400">
              <GitBranch className="h-3.5 w-3.5 shrink-0 text-neutral-400" aria-hidden="true" />
              <code className="truncate font-mono text-[11px]">{booking.branch}</code>
            </div>

            <p className="mt-1.5 line-clamp-1 text-xs text-neutral-600 dark:text-neutral-400">
              {booking.purpose}
            </p>
            <div className="mt-1 text-[11px] tabular-nums text-neutral-500 dark:text-neutral-400">
              Until {formatLocalTime(booking.endTime)}
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-md border border-neutral-100 bg-neutral-50 p-3 text-xs text-neutral-600 dark:border-neutral-800 dark:bg-neutral-950/60 dark:text-neutral-400">
            Available for immediate booking in 30-minute slots.
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-neutral-100 pt-3 dark:border-neutral-800">
        {isBusy && canRelease ? (
          <button
            type="button"
            disabled={releasingId === booking.id}
            onClick={() => onRelease(booking.id)}
            className="rounded-md border border-neutral-300 px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
          >
            {releasingId === booking.id ? 'Releasing...' : 'Release early'}
          </button>
        ) : (
          <span className="text-xs text-neutral-500 dark:text-neutral-400">
            {envItem.url ? 'URL configured' : 'Internal target'}
          </span>
        )}

        <Link
          to={`/environments/${envItem.id}`}
          className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 active:scale-[0.98]"
        >
          {isBusy ? 'Schedule' : 'Book slot'}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </motion.article>
  );
}
