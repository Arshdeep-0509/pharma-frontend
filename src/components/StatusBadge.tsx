import { StockStatus, statusMeta } from "@/lib/medicines";

export default function StatusBadge({ status }: { status: StockStatus }) {
  const { label, className } = statusMeta[status];
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${className}`}
    >
      {label}
    </span>
  );
}
