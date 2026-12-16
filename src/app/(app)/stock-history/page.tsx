"use client";

import { useEffect, useState } from "react";
import { useCurrentUser } from "@/components/AuthProvider";
import Pagination from "@/components/Pagination";
import { stockHistoryApi } from "@/lib/api";
import { canManageUsers } from "@/lib/auth";
import {
  Paged,
  StockAction,
  StockChange,
  StockHistoryEntry,
  formatBillNo,
  formatDate,
  formatPrice,
} from "@/lib/medicines";
import { useDebouncedValue } from "@/lib/useDebouncedValue";

const actionMeta: Record<StockAction, { label: string; className: string }> = {
  added: { label: "Added", className: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  edited: { label: "Edited", className: "bg-amber-50 text-amber-700 ring-amber-600/20" },
  deleted: { label: "Deleted", className: "bg-red-50 text-red-700 ring-red-600/20" },
  sold: { label: "Sold", className: "bg-brand-50 text-brand-700 ring-brand-600/20" },
  bill_deleted: { label: "Returned (bill deleted)", className: "bg-slate-100 text-slate-700 ring-slate-500/20" },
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

function Change({ change: { field, old, new: next } }: { change: StockChange }) {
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

export default function StockHistoryPage() {
  const allowed = canManageUsers(useCurrentUser());
  const [data, setData] = useState<Paged<StockHistoryEntry> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const q = useDebouncedValue(query).trim();
  const [action, setAction] = useState<StockAction | "">("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (!allowed) return;
    let stale = false; // ignore a slow response once the search or page has moved on
    stockHistoryApi.list({ q, action, page }).then(
      (result) => {
        if (stale) return;
        setData(result);
        setError(null);
      },
      (e) => {
        if (!stale) setError((e as Error).message);
      },
    );
    return () => {
      stale = true;
    };
  }, [allowed, q, action, page]);

  if (!allowed) {
    return <p className="text-sm text-slate-600">Only admins and developers can see the stock history.</p>;
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Stock History</h1>
      <p className="mt-1 text-sm text-slate-500">Who changed which medicine, when, and the old and new values</p>

      <section className="mt-6 rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row">
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            aria-label="Search stock history"
            placeholder="Search by medicine, batch no. or person"
            className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-500"
          />
          <select
            value={action}
            onChange={(e) => {
              setAction(e.target.value as StockAction | "");
              setPage(1);
            }}
            aria-label="Type of change"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="">All changes</option>
            {(Object.keys(actionMeta) as StockAction[]).map((a) => (
              <option key={a} value={a}>
                {actionMeta[a].label}
              </option>
            ))}
          </select>
        </div>
        {error && <p className="m-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Changed by</th>
                <th className="px-4 py-3 font-semibold">Medicine</th>
                <th className="px-4 py-3 font-semibold">Action</th>
                <th className="px-4 py-3 font-semibold">Old → New</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data?.items.map((h) => (
                <tr key={h.id} className="align-top hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                    {new Date(h.createdAt).toLocaleString("en-IN")}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                    {h.userName}
                    <span className="block text-xs font-normal text-slate-500">{h.userLogin}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-800">
                    {h.medicineName}
                    <span className="block font-mono text-xs text-slate-500">{h.batchNo}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${actionMeta[h.action].className}`}
                    >
                      {actionMeta[h.action].label}
                    </span>
                    {h.billId !== null && (
                      <span className="mt-1 block font-mono text-xs text-slate-500">{formatBillNo(h.billId)}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <ul className="space-y-0.5">
                      {h.changes.map((c) => (
                        <Change key={c.field} change={c} />
                      ))}
                    </ul>
                  </td>
                </tr>
              ))}
              {data?.items.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                    {q || action ? "No changes match your search." : "No stock changes recorded yet"}
                  </td>
                </tr>
              )}
              {data === null && !error && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-400">Loading…</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {data && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />}
      </section>
    </div>
  );
}
