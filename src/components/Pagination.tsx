type Props = {
  page: number;
  pageSize: number;
  total: number;
  disabled?: boolean;
  onChange: (page: number) => void;
};

const button =
  "rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

/** "Showing 21–40 of 103" with first/previous/next/last buttons. */
export default function Pagination({ page, pageSize, total, disabled, onChange }: Props) {
  if (total === 0) return null;
  const pages = Math.ceil(total / pageSize);
  const atStart = disabled || page <= 1;
  const atEnd = disabled || page >= pages;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3">
      <p className="text-sm text-slate-500">
        Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total.toLocaleString("en-IN")}
      </p>
      {pages > 1 && (
        <nav className="flex flex-wrap items-center gap-2" aria-label="Pages">
          <button className={button} disabled={atStart} onClick={() => onChange(1)}>
            First
          </button>
          <button className={button} disabled={atStart} onClick={() => onChange(page - 1)}>
            Previous
          </button>
          <span className="px-1 text-sm tabular-nums text-slate-600">
            Page {page} of {pages}
          </span>
          <button className={button} disabled={atEnd} onClick={() => onChange(page + 1)}>
            Next
          </button>
          <button className={button} disabled={atEnd} onClick={() => onChange(pages)}>
            Last
          </button>
        </nav>
      )}
    </div>
  );
}
