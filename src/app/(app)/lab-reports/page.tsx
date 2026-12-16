"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useCurrentUser } from "@/components/AuthProvider";
import LabReportForm from "@/components/LabReportForm";
import LabReportViewer from "@/components/LabReportViewer";
import { Icon } from "@/components/Sidebar";
import { labReportsApi } from "@/lib/api";
import { canDeleteBills } from "@/lib/auth";
import { LabReport, formatReportNo, genderLabel } from "@/lib/labTests";
import { formatPrice } from "@/lib/medicines";

export default function LabReportsPage() {
  const canDelete = canDeleteBills(useCurrentUser());
  const [reports, setReports] = useState<LabReport[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [viewing, setViewing] = useState<LabReport | null>(null);
  const [editing, setEditing] = useState<LabReport | null>(null);
  const [deleting, setDeleting] = useState<LabReport | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    labReportsApi.list().then(setReports, (e) => setError((e as Error).message));
  }, []);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (reports ?? []).filter(
      (r) =>
        !q ||
        r.patientName.toLowerCase().includes(q) ||
        formatReportNo(r.id).toLowerCase().includes(q) ||
        (r.patientPhone ?? "").includes(q),
    );
  }, [reports, query]);

  if (editing) {
    return (
      <div>
        <button onClick={() => setEditing(null)} className="text-sm font-medium text-brand-700 hover:underline">
          ← Lab reports
        </button>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">Edit {formatReportNo(editing.id)}</h1>
        <div className="mt-6">
          <LabReportForm
            initial={editing}
            onCancel={() => setEditing(null)}
            onSaved={(r) => {
              setReports((rs) => (rs ?? []).map((x) => (x.id === r.id ? r : x)));
              setEditing(null);
              setViewing(r);
            }}
          />
        </div>
      </div>
    );
  }

  const remove = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await labReportsApi.remove(deleting.id);
      setReports((rs) => (rs ?? []).filter((x) => x.id !== deleting.id));
      setDeleting(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Lab Reports</h1>
          <p className="mt-1 text-sm text-slate-500">Create, edit and print patient lab reports</p>
        </div>
        <Link
          href="/lab-reports/new"
          className="inline-flex items-center gap-2 rounded-lg bg-linear-to-b from-brand-500 to-brand-600 px-4 py-2.5 text-sm font-medium text-white shadow-md shadow-brand-600/25 hover:from-brand-600 hover:to-brand-700"
        >
          <Icon d="M12 5v14M5 12h14" className="h-4 w-4" />
          Create lab report
        </Link>
      </div>

      <section className="mt-6 rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-4">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by patient, phone or report no."
            className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>
        {error && <p className="m-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Report No.</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Patient</th>
                <th className="px-4 py-3 font-semibold">Tests</th>
                <th className="px-4 py-3 text-right font-semibold">Amount</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shown.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">{formatReportNo(r.id)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">{new Date(r.createdAt).toLocaleString("en-IN")}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-800">
                    {r.patientName}
                    <span className="block text-xs text-slate-500">
                      {[r.patientAge != null ? `${r.patientAge}Y` : "", genderLabel(r.patientGender), r.patientPhone]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </td>
                  <td className="max-w-xs truncate px-4 py-3 text-slate-600">{r.tests.map((t) => t.shortName).join(", ")}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums text-slate-900">
                    {formatPrice(r.total)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <button onClick={() => setViewing(r)} className="rounded-md px-2 py-1 font-medium text-brand-700 hover:bg-brand-50">
                      View
                    </button>
                    <button onClick={() => setEditing(r)} className="ml-1 rounded-md px-2 py-1 font-medium text-slate-700 hover:bg-slate-100">
                      Edit
                    </button>
                    {canDelete && (
                      <button onClick={() => setDeleting(r)} className="ml-1 rounded-md px-2 py-1 font-medium text-red-600 hover:bg-red-50">
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {reports !== null && shown.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    {query ? "No reports match your search." : "No lab reports yet"}
                  </td>
                </tr>
              )}
              {reports === null && !error && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">Loading…</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {viewing && <LabReportViewer report={viewing} onClose={() => setViewing(null)} />}

      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={deleteBusy ? undefined : () => setDeleting(null)} />
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-slate-900">Delete lab report {formatReportNo(deleting.id)}?</h2>
            <p className="mt-1 text-sm text-slate-600">
              {deleting.patientName} · {deleting.tests.length} test{deleting.tests.length === 1 ? "" : "s"}. This can&apos;t be undone.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setDeleting(null)}
                disabled={deleteBusy}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={remove}
                disabled={deleteBusy}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleteBusy ? "Deleting…" : "Delete report"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
