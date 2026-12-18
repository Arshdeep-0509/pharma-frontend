import { StockAction, StockChange, formatDate, formatPrice } from "@/lib/medicines";

/** Badge text and colours for each kind of stock change. */
export const actionMeta: Record<StockAction, { label: string; className: string }> = {
  added: { label: "Added", className: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  edited: { label: "Edited", className: "bg-amber-50 text-amber-700 ring-amber-600/20" },
  deleted: { label: "Deleted", className: "bg-red-50 text-red-700 ring-red-600/20" },
  sold: { label: "Sold", className: "bg-brand-50 text-brand-700 ring-brand-600/20" },
  bill_deleted: { label: "Returned (bill deleted)", className: "bg-slate-100 text-slate-700 ring-slate-500/20" },
  bill_edited: { label: "Bill edited", className: "bg-violet-50 text-violet-700 ring-violet-600/20" },
};

const fieldLabels: Record<StockChange["field"], string> = {
  name: "Name",
  batch_no: "Batch no.",
  expiry_date: "Expiry",
  price: "Price",
  quantity: "Quantity",
};

function formatValue(field: StockChange["field"], value: string | number | null) {
  if (value === null) return "—";
  if (field === "price") return formatPrice(Number(value));
  if (field === "expiry_date") return formatDate(String(value));
  return typeof value === "number" ? value.toLocaleString("en-IN") : value;
}

/** One field's old and new value, e.g. "Quantity: 40 → 50 (+10)". */
export function Change({ change: { field, old, new: next } }: { change: StockChange }) {
  const diff = field === "quantity" && old !== null && next !== null ? Number(next) - Number(old) : 0;
  return (
    <li>
      <span className="text-slate-500">{fieldLabels[field]}:</span>{" "}
      <span className="tabular-nums text-slate-600">{formatValue(field, old)}</span>
      <span className="text-slate-400"> → </span>
      <span className="font-semibold tabular-nums text-slate-900">{formatValue(field, next)}</span>
      {diff !== 0 && (
        <span className={`ml-1.5 text-xs font-medium tabular-nums ${diff > 0 ? "text-emerald-700" : "text-red-600"}`}>
          ({diff > 0 ? "+" : ""}
          {diff.toLocaleString("en-IN")})
        </span>
      )}
    </li>
  );
}
