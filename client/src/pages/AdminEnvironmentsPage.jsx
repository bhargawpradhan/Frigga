import { useCallback, useEffect, useState } from 'react';
import { Plus, Server } from 'lucide-react';
import { api } from '../api/client.js';
import { EmptyState } from '../components/EmptyState.jsx';
import { Skeleton } from '../components/Skeleton.jsx';

const INITIAL_FORM = { name: '', type: 'staging', url: '', description: '' };

export default function AdminEnvironmentsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [form, setForm] = useState(INITIAL_FORM);
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const loadEnvironments = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get('/environments?active=all&limit=50');
      setItems(data.items || []);
      setError('');
    } catch (err) {
      setFeedback('');
      setError(err.message || 'Failed to load environments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEnvironments();
  }, [loadEnvironments]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setFeedback('');

    try {
      if (editingId) {
        await api.patch(`/environments/${editingId}`, form);
        setFeedback(`Updated "${form.name}".`);
      } else {
        await api.post('/environments', form);
        setFeedback(`Created "${form.name}".`);
      }
      setForm(INITIAL_FORM);
      setEditingId(null);
      await loadEnvironments();
    } catch (err) {
      setError(err.message || 'Could not save environment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (envItem) => {
    setEditingId(envItem.id);
    setForm({
      name: envItem.name,
      type: envItem.type,
      url: envItem.url || '',
      description: envItem.description || ''
    });
    setFeedback('');
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleActive = async (envItem) => {
    setError('');
    setFeedback('');
    try {
      await api.patch(`/environments/${envItem.id}`, { isActive: !envItem.isActive });
      setFeedback(
        `${envItem.name} ${envItem.isActive ? 'deactivated' : 'reactivated'}.`
      );
      await loadEnvironments();
    } catch (err) {
      setError(err.message || 'Could not update environment status.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-neutral-900 dark:text-neutral-100">
          Manage Environments
        </h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          Create, edit, and deactivate shared staging, QA, and demo targets.
        </p>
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

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-lg border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900"
      >
        <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
          {editingId ? 'Edit environment' : 'Add environment'}
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="env-name"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-300"
            >
              Name
            </label>
            <input
              id="env-name"
              type="text"
              required
              minLength={2}
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="staging-api-02"
              className="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100"
            />
          </div>

          <div>
            <label
              htmlFor="env-type"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-300"
            >
              Type
            </label>
            <select
              id="env-type"
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
              className="mt-1 block h-[38px] w-full rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-900 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100"
            >
              <option value="staging">staging</option>
              <option value="qa">qa</option>
              <option value="demo">demo</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="env-url"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-300"
            >
              URL (optional)
            </label>
            <input
              id="env-url"
              type="url"
              value={form.url}
              onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
              placeholder="https://staging-api-02.internal.envbook.dev"
              className="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="env-desc"
            className="block text-xs font-medium text-neutral-700 dark:text-neutral-300"
          >
            Description
          </label>
          <input
            id="env-desc"
            type="text"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="Notes for developers booking this cluster"
            className="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Saving...' : editingId ? 'Save changes' : 'Create environment'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(INITIAL_FORM);
              }}
              className="rounded-md border border-neutral-300 px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200"
            >
              Cancel edit
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Server}
          title="No environments yet"
          description="Use the form above to register your first shared staging, QA, or demo environment."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
          <table className="w-full min-w-[540px] text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-medium uppercase tracking-wide text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400">
              <tr>
                <th className="px-3 py-3 sm:px-4">Name</th>
                <th className="px-3 py-3 sm:px-4">Type</th>
                <th className="px-3 py-3 sm:px-4">State</th>
                <th className="px-3 py-3 sm:px-4">Description</th>
                <th className="px-3 py-3 text-right sm:px-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="px-3 py-3 font-medium text-neutral-900 sm:px-4 dark:text-neutral-100">
                    {item.name}
                  </td>
                  <td className="px-3 py-3 uppercase text-xs text-neutral-600 sm:px-4 dark:text-neutral-400">
                    {item.type}
                  </td>
                  <td className="px-3 py-3 sm:px-4">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        item.isActive
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400'
                      }`}
                    >
                      {item.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="max-w-[160px] truncate px-3 py-3 text-xs text-neutral-600 sm:px-4 lg:max-w-xs dark:text-neutral-400">
                    {item.description || '—'}
                  </td>
                  <td className="px-3 py-3 text-right sm:px-4">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleEdit(item)}
                        className="rounded border border-neutral-300 px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(item)}
                        className="rounded border border-neutral-300 px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
                      >
                        {item.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
