export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-start rounded-lg border border-dashed border-neutral-300 bg-white p-6 text-left dark:border-neutral-700 dark:bg-neutral-900">
      {Icon && (
        <div className="mb-3 rounded-md border border-neutral-200 bg-neutral-50 p-2 text-neutral-600 dark:border-neutral-800 dark:bg-neutral-800 dark:text-neutral-300">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-neutral-600 dark:text-neutral-400">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
