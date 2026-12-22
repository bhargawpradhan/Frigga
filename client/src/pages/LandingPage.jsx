import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, CalendarCheck2, Clock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const HIGHLIGHTS = [
  {
    icon: ShieldCheck,
    title: 'Atomic slot locking',
    description:
      '30-minute UTC slots backed by a unique partial MongoDB index prevent overlapping reservations under concurrent requests.'
  },
  {
    icon: Clock,
    title: 'Early release & local times',
    description:
      'All schedules render in your browser timezone. Releasing early frees remaining slots immediately while preserving audit history.'
  },
  {
    icon: CalendarCheck2,
    title: 'Live environment visibility',
    description:
      'See who holds each staging, QA, or demo target, which branch is deployed, and when the window ends.'
  }
];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="space-y-12 py-4">
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="max-w-3xl space-y-5"
      >
        <div className="inline-flex items-center rounded-md border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300">
          Shared Staging, QA & Demo Coordination
        </div>

        <h1 className="text-3xl font-semibold tracking-tight text-neutral-900 sm:text-4xl dark:text-neutral-100">
          Book shared environments without overwriting each other&apos;s work.
        </h1>

        <p className="text-base leading-relaxed text-neutral-600 dark:text-neutral-400">
          EnvBook gives engineering teams a single source of truth for staging, QA, and demo
          clusters. Reserve 30-minute windows with branch and purpose metadata, track active
          countdowns, and release early when verification finishes.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            to={user ? '/dashboard' : '/register'}
            className="inline-flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 active:scale-[0.98]"
          >
            {user ? 'Open Dashboard' : 'Create developer account'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          {!user && (
            <Link
              to="/login"
              className="inline-flex items-center rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              Sign in
            </Link>
          )}
        </div>
      </motion.section>

      <section aria-label="Core capabilities" className="grid gap-4 md:grid-cols-3">
        {HIGHLIGHTS.map((item, idx) => {
          const Icon = item.icon;
          return (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: idx * 0.05, ease: 'easeOut' }}
              className="rounded-lg border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900"
            >
              <div className="mb-3 inline-flex rounded-md border border-neutral-200 bg-neutral-50 p-2 text-indigo-600 dark:border-neutral-800 dark:bg-neutral-950 dark:text-indigo-400">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                {item.title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                {item.description}
              </p>
            </motion.div>
          );
        })}
      </section>
    </div>
  );
}
