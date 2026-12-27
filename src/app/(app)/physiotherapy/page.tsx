"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FormError } from "@/components/FormField";
import Pagination from "@/components/Pagination";
import { Icon } from "@/components/Sidebar";
import { physioApi } from "@/lib/api";
import { genderLabel } from "@/lib/labTests";
import { Paged } from "@/lib/medicines";
import { PhysioPatientRow, formatPatientId } from "@/lib/patients";
import { useDebouncedValue } from "@/lib/useDebouncedValue";

export default function PhysiotherapyPage() {
  const [query, setQuery] = useState("");
  const search = useDebouncedValue(query).trim();
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Paged<PhysioPatientRow> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stale = false; // ignore a slow response once the search or page has moved on
    physioApi.list({ q: search, page }).then(
      (r) => {
        if (stale) return;
        setResult(r);
        setError(null);
      },
      (e) => {
        if (!stale) setError((e as Error).message);
      },
    );
    return () => {
      stale = true;
    };
  }, [search, page]);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Physiotherapy</h1>
          <p className="mt-1 text-sm text-slate-500">Patients, their slots and session reports</p>
        </div>
        <Link
          href="/physiotherapy/new"
          className="inline-flex items-center gap-2 rounded-lg bg-linear-to-b from-brand-500 to-brand-600 px-4 py-2.5 text-sm font-medium text-white shadow-md shadow-brand-600/25 hover:from-brand-600 hover:to-brand-700"
        >
          <Icon d="M12 5v14M5 12h14" className="h-4 w-4" />
          New patient
        </Link>
      </div>

      <section className="mt-6 rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-4">
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            aria-label="Search patients"
            placeholder="Search by patient ID, name or phone"
            className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>
        {error && (
          <div className="p-4">
            <FormError message={error} />
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Patient ID</th>
                <th className="px-4 py-3 font-semibold">Patient</th>
                <th className="px-4 py-3 font-semibold">Phone</th>
                <th className="px-4 py-3 font-semibold">Latest slot</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {result?.items.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">{formatPatientId(p.id)}</td>
                  <td className="px-4 py-3 text-slate-800">
                    {p.name}
                    <span className="block text-xs text-slate-500">
                      {[p.age != null ? `${p.age}Y` : "", genderLabel(p.gender)].filter(Boolean).join(" · ")}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-600">{p.phone}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                    {p.slotCount === 0 ? (
                      "No slots"
                    ) : (
                      <>
                        Slot {p.slotCount}: {p.sessionsDone}/{p.sessionsTotal} done
                        {p.sessionsPending === 0 && <span className="block text-xs font-medium text-emerald-700">Completed</span>}
                      </>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <Link
                      href={`/physiotherapy/patient?id=${p.id}`}
                      aria-label={`Open ${p.name}`}
                      className="rounded-md px-2 py-1 font-medium text-brand-700 hover:bg-brand-50"
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
              {result?.items.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                    {search ? "No patients match your search." : "No physiotherapy patients yet"}
                  </td>
                </tr>
              )}
              {result === null && !error && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-400">Loading…</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {result && <Pagination page={result.page} pageSize={result.pageSize} total={result.total} onChange={setPage} />}
      </section>
    </div>
  );
}
