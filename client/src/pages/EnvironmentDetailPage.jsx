import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, GitBranch, User as UserIcon } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { BookingTimeline } from '../components/BookingTimeline.jsx';
import { CountdownRing } from '../components/CountdownRing.jsx';
import { Skeleton } from '../components/Skeleton.jsx';
import { formatLocalDateTime, formatLocalTime } from '../utils/time.js';

export default function EnvironmentDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();

  const [envData, setEnvData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [selection, setSelection] = useState(null);
  const [branch, setBranch] = useState('');
  const [purpose, setPurpose] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadEnvironment = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true);
    try {
      const data = await api.get(`/environments/${id}`);
      setEnvData(data.environment);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load environment.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadEnvironment(true);
  }, [loadEnvironment]);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleBook = async (e) => {
    e.preventDefault();
    if (!selection) {
      setError('Select at least one 30-minute slot on the timeline.');
      return;
    }

    setSubmitting(true);
    setError('');
    setFeedback('');

    try {
      await api.post('/bookings', {
        environmentId: id,
        startTime: selection.startTime,
        endTime: selection.endTime,
        branch: branch.trim(),
        purpose: purpose.trim()
      });
      setFeedback(
        `Booked ${formatLocalTime(selection.startTime)} – ${formatLocalTime(selection.endTime)}.`
      );
      setSelection(null);
      setBranch('');
      setPurpose('');
      await loadEnvironment(false);
    } catch (err) {
      setError(err.message || 'Booking failed.');
      if (err.status === 409) {
        await loadEnvironment(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleBookingAction = async (bookingId, action) => {
    setActionId(bookingId);
    setError('');
    setFeedback('');
    try {
      await api.post(`/bookings/${bookingId}/${action}`, {});
      setFeedback(
        action === 'release'
          ? 'Booking released early. Remaining slots are now free.'
          : 'Upcoming booking cancelled.'
      );
      await loadEnvironment(false);
    } catch (err) {
      setError(err.message || `Could not ${action} booking.`);
    } finally {
      setActionId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!envData) {
    return (
      <div className="space-y-4">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to dashboard
        </Link>
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          {error || 'Environment not found.'}
        </div>
      </div>
    );
  }

  const current = envData.currentBooking;
  const canReleaseCurrent =
    current && (user?.role === 'admin' || current.user?.id === user?.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Dashboard
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold text-neutral-900 dark:text-neutral-100">
              {envData.name}
            </h1>
            <span className="rounded border border-neutral-200 bg-neutral-100 px-2 py-0.5 text-xs font-medium uppercase text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
              {envData.type}
            </span>
            {!envData.isActive && (
              <span className="rounded bg-neutral-200 px-2 py-0.5 text-xs font-medium text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                Inactive
              </span>
            )}
          </div>
          {envData.description && (
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
              {envData.description}
            </p>
          )}
        </div>

        {envData.url && (
          <a
            href={envData.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
          >
            Open target
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        )}
      </div>

      {current && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/30">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              <UserIcon className="h-4 w-4 text-neutral-600 dark:text-neutral-400" aria-hidden="true" />
              Currently held by {current.user?.name || 'Developer'}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-700 dark:text-neutral-300">
              <span className="inline-flex items-center gap-1">
                <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                <code className="font-mono">{current.branch}</code>
              </span>
              <span>{current.purpose}</span>
              <span className="tabular-nums">
                Ends {formatLocalTime(current.endTime)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <CountdownRing
              startTime={current.startTime}
              endTime={current.endTime}
              nowMs={nowMs}
              size={38}
            />
            {canReleaseCurrent && (
              <button
                type="button"
                disabled={actionId === current.id}
                onClick={() => handleBookingAction(current.id, 'release')}
                className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800"
              >
                {actionId === current.id ? 'Releasing...' : 'Release early'}
              </button>
            )}
          </div>
        </div>
      )}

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

      <BookingTimeline
        bookings={envData.bookings || []}
        selection={selection}
        onSelectRange={setSelection}
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <form
          onSubmit={handleBook}
          className="space-y-4 rounded-lg border border-neutral-200 bg-white p-4 lg:col-span-3 dark:border-neutral-800 dark:bg-neutral-900"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Reserve selected window
            </h2>
            {selection ? (
              <span className="tabular-nums rounded bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                {formatLocalTime(selection.startTime)} – {formatLocalTime(selection.endTime)} (
                {selection.slotCount * 30} min)
              </span>
            ) : (
              <span className="text-xs text-neutral-500 dark:text-neutral-400">
                No slots selected
              </span>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="booking-branch"
                className="block text-xs font-medium text-neutral-700 dark:text-neutral-300"
              >
                Git branch
              </label>
              <input
                id="booking-branch"
                type="text"
                required
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                placeholder="feat/checkout-v2"
                className="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 font-mono text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-indigo-600 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100"
              />
            </div>

            <div>
              <label
                htmlFor="booking-purpose"
                className="block text-xs font-medium text-neutral-700 dark:text-neutral-300"
              >
                Purpose
              </label>
              <input
                id="booking-purpose"
                type="text"
                required
                minLength={3}
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="Verify webhook retries before release"
                className="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-indigo-600 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={!envData.isActive || !selection || submitting}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? 'Booking...' : 'Confirm booking'}
            </button>
            {!envData.isActive && (
              <span className="text-xs text-neutral-600 dark:text-neutral-400">
                This environment is inactive and cannot be booked.
              </span>
            )}
            {selection && (
              <button
                type="button"
                onClick={() => setSelection(null)}
                className="rounded-md border border-neutral-300 px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
              >
                Clear selection
              </button>
            )}
          </div>
        </form>

        <div className="rounded-lg border border-neutral-200 bg-white p-4 lg:col-span-2 dark:border-neutral-800 dark:bg-neutral-900">
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            Active & upcoming windows
          </h2>
          {(envData.bookings || []).length === 0 ? (
            <p className="mt-3 text-xs text-neutral-500 dark:text-neutral-400">
              No active or upcoming bookings in the next 24 hours.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-neutral-100 dark:divide-neutral-800">
              {envData.bookings.map((b) => {
                const isOwnerOrAdmin = user?.role === 'admin' || b.user?.id === user?.id;
                const startMs = new Date(b.startTime).getTime();
                const endMs = new Date(b.endTime).getTime();
                const isUpcoming = startMs > nowMs;
                const isRunning = startMs <= nowMs && endMs > nowMs;

                return (
                  <li key={b.id} className="flex items-start justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <div className="tabular-nums text-xs font-medium text-neutral-900 dark:text-neutral-100">
                        {formatLocalDateTime(b.startTime)} – {formatLocalTime(b.endTime)}
                      </div>
                      <div className="truncate text-xs text-neutral-600 dark:text-neutral-400">
                        {b.user?.name} · <code className="font-mono text-[11px]">{b.branch}</code>
                      </div>
                    </div>

                    {isOwnerOrAdmin && (isUpcoming || isRunning) && (
                      <button
                        type="button"
                        disabled={actionId === b.id}
                        onClick={() =>
                          handleBookingAction(b.id, isRunning ? 'release' : 'cancel')
                        }
                        className="shrink-0 rounded border border-neutral-300 px-2 py-1 text-[11px] font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
                      >
                        {isRunning ? 'Release' : 'Cancel'}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
