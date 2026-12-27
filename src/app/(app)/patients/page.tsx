"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FormError } from "@/components/FormField";
import Pagination from "@/components/Pagination";
import { patientsApi } from "@/lib/api";
import { genderLabel } from "@/lib/labTests";
import { Paged } from "@/lib/medicines";
import { PatientRow, formatPatientId } from "@/lib/patients";
import { useDebouncedValue } from "@/lib/useDebouncedValue";

/** Every patient of the hospital, for admins and developers. */
export default function PatientsPage() {
  const [query, setQuery] = useState("");
  const search = useDebouncedValue(query).trim();
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Paged<PatientRow> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stale = false; // ignore a slow response once the search or page has moved on
    patientsApi.list({ q: search, page }).then(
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
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Patients</h1>
      <p className="mt-1 text-sm text-slate-500">Everyone registered through billing or physiotherapy</p>

      <section className="mt-6 rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-4">
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            aria-label="Search all patients"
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
                <th className="px-4 py-3 font-semibold">Registered</th>
                <th className="px-4 py-3 text-right font-semibold">Bills</th>
                <th className="px-4 py-3 text-right font-semibold">Physio slots</th>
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
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                    {new Date(p.createdAt).toLocaleDateString("en-IN")}
                    <span className="block text-xs capitalize text-slate-500">{p.source}</span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700">{p.billCount}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700">{p.slotCount}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <Link
                      href={`/patients/details?id=${p.id}`}
                      aria-label={`View ${p.name}`}
                      className="rounded-md px-2 py-1 font-medium text-brand-700 hover:bg-brand-50"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}
              {result?.items.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    {search ? "No patients match your search." : "No patients yet"}
                  </td>
                </tr>
              )}
              {result === null && !error && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">Loading…</td>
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
