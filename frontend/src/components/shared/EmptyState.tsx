interface EmptyStateProps {
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void; disabled?: boolean };
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="rounded-md border border-dashed border-slate-300 px-5 py-10 text-center">
      <p className="text-sm text-slate-500">{title}</p>
      {description ? (
        <p className="mt-1 text-xs text-slate-400">{description}</p>
      ) : null}
      {action ? (
        <button
          className="mt-3 rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 disabled:text-slate-400"
          disabled={action.disabled}
          onClick={action.onClick}
          type="button"
        >
          {action.label}
        </button>
      ) : null}
    </div>
  );
}
