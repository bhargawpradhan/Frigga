import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search, Server } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { EnvironmentCard } from '../components/EnvironmentCard.jsx';
import { DashboardSkeleton } from '../components/Skeleton.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { StatCounter } from '../components/StatCounter.jsx';

const POLL_INTERVAL_MS = 30_000;

export default function DashboardPage() {
  const { user } = useAuth();
  const [environments, setEnvironments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [releasingId, setReleasingId] = useState(null);

  useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(search), 200);
    return () => clearTimeout(id);
  }, [search]);

  const fetchEnvironments = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '50', active: 'true' });
      if (typeFilter) params.set('type', typeFilter);
      if (debouncedSearch.trim()) params.set('q', debouncedSearch.trim());
      const data = await api.get(`/environments?${params.toString()}`);
      setEnvironments(data.items || []);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load environments.');
    } finally {
      setLoading(false);
    }
  }, [typeFilter, debouncedSearch]);

  useEffect(() => {
    fetchEnvironments(true);
  }, [fetchEnvironments]);

  // 1-second local clock tick for live countdowns
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Poll at most every 30s and pause when tab is hidden
  useEffect(() => {
    let intervalId = null;

    const startPolling = () => {
      if (intervalId || document.visibilityState === 'hidden') return;
      intervalId = setInterval(() => {
        if (document.visibilityState === 'visible') {
          fetchEnvironments(false);
        }
      }, POLL_INTERVAL_MS);
    };

    const stopPolling = () => {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchEnvironments(false);
        startPolling();
      } else {
        stopPolling();
      }
    };

    startPolling();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      stopPolling();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [fetchEnvironments]);

  const handleRelease = async (bookingId) => {
    setReleasingId(bookingId);
    setFeedback('');
    setError('');
    try {
      await api.post(`/bookings/${bookingId}/release`, {});
      setFeedback('Environment released early. Remaining slots are now free.');
      await fetchEnvironments(false);
    } catch (err) {
      setError(err.message || 'Could not release booking.');
    } finally {
      setReleasingId(null);
    }
  };

  const stats = useMemo(() => {
    const total = environments.length;
    const busy = environments.filter((e) => e.status === 'busy').length;
    const free = total - busy;
    return { total, busy, free };
  }, [environments]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-neutral-900 dark:text-neutral-100">
            Environment Dashboard
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            Live availability across shared staging, QA, and demo targets.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchEnvironments(false)}
          className="inline-flex items-center gap-1.5 rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCounter value={stats.total} label="Active environments" />
        <StatCounter value={stats.free} label="Available now" />
        <StatCounter value={stats.busy} label="Currently held" />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by environment name or description..."
            aria-label="Filter environments"
            className="block w-full rounded-md border border-neutral-300 bg-white py-2 pl-9 pr-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-indigo-600 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
          />
        </div>

        <div className="flex items-center gap-1 rounded-md border border-neutral-200 bg-white p-1 dark:border-neutral-800 dark:bg-neutral-900">
          {[
            { label: 'All', value: '' },
            { label: 'Staging', value: 'staging' },
            { label: 'QA', value: 'qa' },
            { label: 'Demo', value: 'demo' }
          ].map((tab) => (
            <button
              key={tab.label}
              type="button"
              onClick={() => setTypeFilter(tab.value)}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                typeFilter === tab.value
                  ? 'bg-indigo-600 text-white'
                  : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          {feedback}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => fetchEnvironments(true)}
            className="rounded border border-red-300 px-2 py-1 text-xs font-medium hover:bg-red-100 dark:border-red-800 dark:hover:bg-red-900/40"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <DashboardSkeleton />
      ) : environments.length === 0 ? (
        <EmptyState
          icon={Server}
          title="No matching environments"
          description="No active environments matched your current filter. Clear the search or contact an admin to add one."
          action={
            (typeFilter || search) && (
              <button
                type="button"
                onClick={() => {
                  setTypeFilter('');
                  setSearch('');
                }}
                className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
              >
                Reset filters
              </button>
            )
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {environments.map((envItem) => {
            const holderId = envItem.currentBooking?.user?.id;
            const canRelease = Boolean(
              envItem.currentBooking && (user?.role === 'admin' || holderId === user?.id)
            );
            return (
              <EnvironmentCard
                key={envItem.id}
                envItem={envItem}
                nowMs={nowMs}
                canRelease={canRelease}
                onRelease={handleRelease}
                releasingId={releasingId}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
