import { useCallback, useEffect, useState } from 'react';
import { History as HistoryIcon } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { Skeleton } from '../components/Skeleton.jsx';
import { formatLocalDateTime, formatLocalTime } from '../utils/time.js';

const STATUS_BADGES = {
  active: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  released: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  cancelled: 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400'
};

export default function HistoryPage() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [actionId, setActionId] = useState(null);

  const loadHistory = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '15' });
      if (statusFilter) params.set('status', statusFilter);
      const data = await api.get(`/bookings?${params.toString()}`);
      setItems(data.items || []);
      setPagination(data.pagination);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load booking history.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadHistory(1);
  }, [loadHistory]);

  const handleAction = async (bookingId, action) => {
    setActionId(bookingId);
    setFeedback('');
    setError('');
    try {
      await api.post(`/bookings/${bookingId}/${action}`, {});
      setFeedback(action === 'release' ? 'Booking released early.' : 'Booking cancelled.');
      await loadHistory(pagination.page);
    } catch (err) {
      setError(err.message || `Could not ${action} booking.`);
    } finally {
      setActionId(null);
    }
  };

  const nowMs = Date.now();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-neutral-900 dark:text-neutral-100">
            Booking History
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            Audit log of active, released, and cancelled reservations in your local timezone.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-md border border-neutral-200 bg-white p-1 dark:border-neutral-800 dark:bg-neutral-900">
          {[
            { label: 'All', value: '' },
            { label: 'Active', value: 'active' },
            { label: 'Released', value: 'released' },
            { label: 'Cancelled', value: 'cancelled' }
          ].map((tab) => (
            <button
              key={tab.label}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                statusFilter === tab.value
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
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={HistoryIcon}
          title="No bookings found"
          description="No reservations matched this status filter yet."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-medium uppercase tracking-wide text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400">
              <tr>
                <th className="px-4 py-3">Environment</th>
                <th className="px-4 py-3">Developer</th>
                <th className="px-4 py-3">Window</th>
                <th className="px-4 py-3">Branch &amp; Purpose</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {items.map((item) => {
                const startMs = new Date(item.startTime).getTime();
                const endMs = new Date(item.endTime).getTime();
                const isOwnerOrAdmin = user?.role === 'admin' || item.userId === user?.id;
                const isRunning = item.status === 'active' && startMs <= nowMs && endMs > nowMs;
                const isUpcoming = item.status === 'active' && startMs > nowMs;

                return (
                  <tr key={item.id} className="hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40">
                    <td className="px-4 py-3 font-medium text-neutral-900 dark:text-neutral-100">
                      {item.environment?.name || 'Environment'}
                    </td>
                    <td className="px-4 py-3 text-neutral-700 dark:text-neutral-300">
                      {item.user?.name || 'Developer'}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-xs text-neutral-700 dark:text-neutral-300">
                      <div>{formatLocalDateTime(item.startTime)}</div>
                      <div className="text-neutral-500 dark:text-neutral-400">
                        to {formatLocalTime(item.endTime)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <code className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-xs text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200">
                        {item.branch}
                      </code>
                      <div className="mt-1 max-w-xs truncate text-xs text-neutral-600 dark:text-neutral-400">
                        {item.purpose}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium capitalize ${
                          STATUS_BADGES[item.status] || STATUS_BADGES.cancelled
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isOwnerOrAdmin && (isRunning || isUpcoming) ? (
                        <button
                          type="button"
                          disabled={actionId === item.id}
                          onClick={() => handleAction(item.id, isRunning ? 'release' : 'cancel')}
                          className="rounded border border-neutral-300 px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
                        >
                          {isRunning ? 'Release' : 'Cancel'}
                        </button>
                      ) : (
                        <span className="text-xs text-neutral-500 dark:text-neutral-400">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-neutral-600 dark:text-neutral-400">
          <span className="tabular-nums">
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => loadHistory(pagination.page - 1)}
              className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => loadHistory(pagination.page + 1)}
              className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
