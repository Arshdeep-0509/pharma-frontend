"use client";

import { useMemo, useState } from "react";
import { useCurrentUser } from "@/components/AuthProvider";
import { useInventory } from "@/components/InventoryProvider";
import MedicineFormModal from "@/components/MedicineFormModal";
import StatusBadge from "@/components/StatusBadge";
import { Icon } from "@/components/Sidebar";
import { canDeleteMedicines } from "@/lib/auth";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import {
  Medicine,
  StockStatus,
  daysUntil,
  formatDate,
  formatPrice,
  getStatus,
  statusMeta,
} from "@/lib/medicines";

type SortKey = "name" | "batchNo" | "expiryDate" | "price" | "quantity";

const columns: { key: SortKey; label: string; align?: "right" }[] = [
  { key: "name", label: "Medicine Name" },
  { key: "batchNo", label: "Batch No." },
  { key: "expiryDate", label: "Expiry Date" },
  { key: "price", label: "Price", align: "right" },
  { key: "quantity", label: "Quantity", align: "right" },
];

type ViewMode = "table" | "grid";

const views: { key: ViewMode; label: string; icon: string }[] = [
  { key: "table", label: "Table", icon: "M3 6h18M3 12h18M3 18h18" },
  { key: "grid", label: "Grid", icon: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" },
];

function expiryHint(days: number) {
  return {
    text: days < 0 ? `Expired ${-days}d ago` : days === 0 ? "Expires today" : `${days}d left`,
    className: days < 0 ? "text-red-600" : days <= 90 ? "text-orange-600" : "text-slate-400",
  };
}

export default function StockPage() {
  const { medicines, addMedicine, updateMedicine, deleteMedicine } = useInventory();
  const canDelete = canDeleteMedicines(useCurrentUser());
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query);
  const [statusFilter, setStatusFilter] = useState<StockStatus | "all">("all");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "name", dir: 1 });
  const [view, setView] = useState<ViewMode>("table");
  const [editing, setEditing] = useState<Medicine | "new" | null>(null);
  const [deleting, setDeletingState] = useState<Medicine | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const setDeleting = (m: Medicine | null) => {
    setDeleteError(null);
    setDeletingState(m);
  };

  const rows = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return medicines
      .map((m) => ({ ...m, status: getStatus(m) }))
      .filter(
        (m) =>
          (statusFilter === "all" || m.status === statusFilter) &&
          (!q || m.name.toLowerCase().includes(q) || m.batchNo.toLowerCase().includes(q)),
      )
      .sort((a, b) => {
        const av = a[sort.key];
        const bv = b[sort.key];
        const cmp = typeof av === "number" ? av - (bv as number) : String(av).localeCompare(String(bv));
        return cmp * sort.dir;
      });
  }, [medicines, debouncedQuery, statusFilter, sort]);

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: 1 }));

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Stock Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            {medicines.length} medicine batches in inventory
          </p>
        </div>
        <button
          onClick={() => setEditing("new")}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-linear-to-b from-brand-500 to-brand-600 shadow-md shadow-brand-600/25 px-4 py-2.5 text-sm font-medium text-white hover:from-brand-600 hover:to-brand-700"
        >
          <Icon d="M12 5v14M5 12h14" className="h-4 w-4" />
          Add Medicine
        </button>
      </div>

      {/* Toolbar */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">
            <Icon d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" className="h-4 w-4" />
          </span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by medicine name or batch no."
            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StockStatus | "all")}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-brand-500"
        >
          <option value="all">All statuses</option>
          {(Object.keys(statusMeta) as StockStatus[]).map((s) => (
            <option key={s} value={s}>
              {statusMeta[s].label}
            </option>
          ))}
        </select>
        {view === "grid" && (
          <div className="flex">
            <select
              value={sort.key}
              onChange={(e) => setSort((s) => ({ ...s, key: e.target.value as SortKey }))}
              aria-label="Sort by"
              className="flex-1 rounded-l-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-brand-500"
            >
              {columns.map((col) => (
                <option key={col.key} value={col.key}>
                  Sort: {col.label}
                </option>
              ))}
            </select>
            <button
              onClick={() => toggleSort(sort.key)}
              aria-label={sort.dir === 1 ? "Ascending" : "Descending"}
              className="rounded-r-lg border border-l-0 border-slate-300 bg-white px-3 text-sm text-brand-600 hover:bg-slate-50"
            >
              {sort.dir === -1 ? "▼" : "▲"}
            </button>
          </div>
        )}
        <div className="inline-flex rounded-lg border border-slate-300 bg-white p-1" role="group" aria-label="View">
          {views.map((v) => (
            <button
              key={v.key}
              onClick={() => setView(v.key)}
              aria-pressed={view === v.key}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${
                view === v.key ? "bg-linear-to-b from-brand-500 to-brand-600 shadow-md shadow-brand-600/25 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon d={v.icon} className="h-4 w-4" />
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {view === "grid" ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {rows.map((m) => {
            const hint = expiryHint(daysUntil(m.expiryDate));
            return (
              <div
                key={m.id}
                className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold text-slate-900" title={m.name}>
                      {m.name}
                    </h3>
                    <p className="mt-0.5 font-mono text-xs text-slate-500">{m.batchNo}</p>
                  </div>
                  <StatusBadge status={m.status} />
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500">Quantity</dt>
                    <dd className="font-semibold tabular-nums text-slate-900">
                      {m.quantity.toLocaleString("en-IN")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Price</dt>
                    <dd className="tabular-nums text-slate-700">{formatPrice(m.price)}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-slate-500">Expiry</dt>
                    <dd className="text-slate-700">
                      {formatDate(m.expiryDate)} <span className={`text-xs ${hint.className}`}>· {hint.text}</span>
                    </dd>
                  </div>
                </dl>
                <div className="mt-4 flex justify-end gap-1 border-t border-slate-100 pt-3">
                  <button
                    onClick={() => setEditing(m)}
                    className="rounded-md px-2 py-1 text-sm font-medium text-brand-700 hover:bg-brand-50"
                  >
                    Edit
                  </button>
                  {canDelete && (
                    <button
                      onClick={() => setDeleting(m)}
                      className="rounded-md px-2 py-1 text-sm font-medium text-red-600 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {rows.length === 0 && (
            <div className="col-span-full rounded-2xl border border-slate-200/80 bg-white px-4 py-12 text-center text-sm text-slate-500 shadow-sm">
              {medicines.length === 0
                ? "No medicines in inventory yet. Click “Add Medicine” to get started."
                : "No medicines match your search."}
            </div>
          )}
        </div>
      ) : (
      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={`whitespace-nowrap px-4 py-3 font-semibold text-slate-600 ${
                      col.align === "right" ? "text-right" : "text-left"
                    }`}
                  >
                    <button
                      onClick={() => toggleSort(col.key)}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      {col.label}
                      <span className={sort.key === col.key ? "text-brand-600" : "text-slate-300"}>
                        {sort.key === col.key && sort.dir === -1 ? "▼" : "▲"}
                      </span>
                    </button>
                  </th>
                ))}
                <th className="px-4 py-3 text-left font-semibold text-slate-600">Status</th>
                <th className="px-4 py-3 text-right font-semibold text-slate-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((m) => {
                const hint = expiryHint(daysUntil(m.expiryDate));
                return (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">{m.name}</td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">{m.batchNo}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="text-slate-700">{formatDate(m.expiryDate)}</div>
                      <div className={`text-xs ${hint.className}`}>{hint.text}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-slate-700">
                      {formatPrice(m.price)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums font-medium text-slate-900">
                      {m.quantity.toLocaleString("en-IN")}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <StatusBadge status={m.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <button
                        onClick={() => setEditing(m)}
                        className="rounded-md px-2 py-1 text-sm font-medium text-brand-700 hover:bg-brand-50"
                      >
                        Edit
                      </button>
                      {canDelete && (
                        <button
                          onClick={() => setDeleting(m)}
                          className="ml-1 rounded-md px-2 py-1 text-sm font-medium text-red-600 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    {medicines.length === 0
                      ? "No medicines in inventory yet. Click “Add Medicine” to get started."
                      : "No medicines match your search."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {editing && (
        <MedicineFormModal
          initial={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSave={async (input) => {
            if (editing === "new") await addMedicine(input);
            else await updateMedicine(editing.id, input);
            setEditing(null);
          }}
        />
      )}

      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setDeleting(null)} />
          <div className="relative w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-slate-900">Delete medicine?</h2>
            <p className="mt-2 text-sm text-slate-600">
              <span className="font-medium">{deleting.name}</span> (batch {deleting.batchNo}) will be
              removed from inventory.
            </p>
            {deleteError && (
              <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{deleteError}</p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setDeleting(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                disabled={deleteBusy}
                onClick={async () => {
                  setDeleteBusy(true);
                  setDeleteError(null);
                  try {
                    await deleteMedicine(deleting.id);
                    setDeleting(null);
                  } catch (e) {
                    setDeleteError((e as Error).message);
                  } finally {
                    setDeleteBusy(false);
                  }
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleteBusy ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
