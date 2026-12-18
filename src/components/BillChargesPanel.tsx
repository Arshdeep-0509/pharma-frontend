"use client";

import { useState } from "react";
import { useCurrentUser } from "@/components/AuthProvider";
import { can } from "@/lib/auth";
import { LAB_PACKAGES, LAB_TESTS, formatReportNo, testChargeName } from "@/lib/labTests";
import { BillCharge, ChargeCategory, formatPrice } from "@/lib/medicines";
import { useLabReports } from "@/lib/useLabReports";

type Preset = { description: string; price: number; unit?: string };

// Default amounts from the clinic's rate card. They are only defaults: the amount and
// quantity can be changed on the bill after adding.
const PRESETS: Record<Exclude<ChargeCategory, "Lab" | "Other">, Preset[]> = {
  Consultation: [
    { description: "General consultation", price: 500 },
    { description: "Specialist consultation", price: 1000 },
  ],
  Nursing: [
    { description: "Nursing charges", price: 200 },
    { description: "Bed charges", price: 300 },
    { description: "Nursing + bed charges (more than 3 hrs)", price: 1000 },
    { description: "Nursing + bed charges (morning till evening)", price: 1500 },
  ],
  Room: [
    { description: "Room charges - without AC", price: 3000, unit: "per day" },
    { description: "Room charges - with AC", price: 4000, unit: "per day" },
  ],
};

const TABS: { id: ChargeCategory; label: string }[] = [
  { id: "Consultation", label: "Consultation" },
  { id: "Lab", label: "Lab tests" },
  { id: "Nursing", label: "Nursing & bed" },
  { id: "Room", label: "Room" },
  { id: "Other", label: "Other" },
];

const chip =
  "flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 text-left text-sm hover:border-brand-300 hover:bg-brand-50";

/** Quick-add panel for consultation, lab, nursing/bed, room and custom charges on a bill. */
export default function BillChargesPanel({ onAdd }: { onAdd: (charge: BillCharge) => void }) {
  const [tab, setTab] = useState<ChargeCategory>("Consultation");
  // Lab reports hold patients' results, so the picker needs lab report access too.
  const canLab = can(useCurrentUser(), "lab");
  const { query, setQuery, search, result, error } = useLabReports(canLab);
  const [reportId, setReportId] = useState("");
  const [custom, setCustom] = useState({ description: "", price: "" });

  const reports = result?.items ?? [];
  // Looked up in the current results, so a report that a new search removed can't be added.
  const selected = reports.find((r) => String(r.id) === reportId);

  const add = (category: ChargeCategory, description: string, price: number) =>
    onAdd({ category, description, price, quantity: 1 });

  const addReport = () => {
    if (!selected) return;
    for (const c of selected.charges) add("Lab", `${c.name} (${formatReportNo(selected.id)})`, c.amount);
    setReportId("");
  };

  return (
    <section className="mt-6 rounded-2xl border border-slate-200/80 bg-white shadow-sm">
      <header className="border-b border-slate-100 px-5 pt-4">
        <h2 className="font-semibold text-slate-900">Consultation, lab & hospital charges</h2>
        <p className="mt-0.5 text-xs text-slate-500">Click to add to the current bill — amounts can be changed there</p>
        <nav className="-mb-px mt-3 flex gap-1 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${
                tab === t.id ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      <div className="p-5">
        {tab === "Lab" ? (
          <div className="space-y-5">
            {canLab && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">From a lab report</p>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search lab reports"
                placeholder="Search by report no., patient, phone or doctor"
                className="mb-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-500"
              />
              <div className="flex flex-wrap gap-2">
                <select
                  value={selected ? reportId : ""}
                  aria-label="Lab report"
                  onChange={(e) => setReportId(e.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-500"
                >
                  <option value="">{result === null
                      ? "Loading lab reports…"
                      : reports.length
                        ? "Select a lab report…"
                        : search
                          ? "No reports match your search"
                          : "No lab reports yet"}</option>
                  {reports.map((r) => (
                    <option key={r.id} value={r.id}>
                      {formatReportNo(r.id)} · {r.patientName} · {r.tests.map((t) => t.shortName).join(", ")} · {formatPrice(r.total)}
                    </option>
                  ))}
                </select>
                <button
                  onClick={addReport}
                  disabled={!selected}
                  className="rounded-lg bg-linear-to-b from-brand-500 to-brand-600 px-4 py-2 text-sm font-medium text-white shadow-md shadow-brand-600/25 disabled:opacity-50"
                >
                  Add report charges
                </button>
              </div>
              {error && <p className="mt-2 text-xs text-red-700">Couldn&apos;t load lab reports: {error}</p>}
              {result && result.total > reports.length && (
                <p className="mt-2 text-xs text-slate-500">
                  Showing the newest {reports.length} of {result.total.toLocaleString("en-IN")}. Search to find older reports.
                </p>
              )}
            </div>
            )}
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Packages</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {LAB_PACKAGES.map((p) => (
                  <button key={p.code} onClick={() => add("Lab", p.name, p.price)} className={chip}>
                    <span className="font-medium text-slate-900">{p.name}</span>
                    <span className="tabular-nums text-slate-600">{formatPrice(p.price)}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Individual tests</p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {LAB_TESTS.map((t) => (
                  <button key={t.code} onClick={() => add("Lab", testChargeName(t), t.price)} className={chip} title={t.fullName}>
                    <span className="truncate font-medium text-slate-900">{t.shortName}</span>
                    <span className="tabular-nums text-slate-600">{formatPrice(t.price)}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : tab === "Other" ? (
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const price = Number(custom.price);
              if (!custom.description.trim() || !(price >= 0) || custom.price === "") return;
              add("Other", custom.description.trim(), price);
              setCustom({ description: "", price: "" });
            }}
          >
            <input
              value={custom.description}
              onChange={(e) => setCustom((c) => ({ ...c, description: e.target.value }))}
              placeholder="Description (e.g. Injection charges, Dressing)"
              className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-500"
            />
            <input
              type="number"
              min={0}
              value={custom.price}
              onChange={(e) => setCustom((c) => ({ ...c, price: e.target.value }))}
              placeholder="Amount ₹"
              className="w-32 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-500"
            />
            <button className="rounded-lg bg-linear-to-b from-brand-500 to-brand-600 px-4 py-2 text-sm font-medium text-white shadow-md shadow-brand-600/25">
              Add
            </button>
          </form>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {PRESETS[tab].map((p) => (
              <button key={p.description} onClick={() => add(tab, p.description, p.price)} className={chip}>
                <span className="font-medium text-slate-900">{p.description}</span>
                <span className="whitespace-nowrap tabular-nums text-slate-600">
                  {formatPrice(p.price)}
                  {p.unit && <span className="text-xs text-slate-400"> {p.unit}</span>}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
