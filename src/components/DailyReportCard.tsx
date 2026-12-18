"use client";

import { useState } from "react";
import { Icon } from "@/components/Sidebar";
import { Change } from "@/components/StockChange";
import { reportsApi } from "@/lib/api";
import { DailyReport, StockHistoryEntry, formatBillNo, formatDate, formatPrice } from "@/lib/medicines";
import { downloadDailyReportCsv, downloadDailyReportPdf, newStockUnits } from "@/lib/reportExport";

/** Today as YYYY-MM-DD in the browser's time zone (the hospital's, India). */
const today = () => new Date().toLocaleDateString("en-CA");
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
const n = (x: number) => x.toLocaleString("en-IN");

function Section({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200/80">
      <h4 className="border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-sm font-semibold text-slate-800">
        {title}
        {count !== undefined && <span className="ml-1 font-normal text-slate-400">({count})</span>}
      </h4>
      {children}
    </section>
  );
}

const Empty = ({ text }: { text: string }) => <p className="px-4 py-6 text-center text-sm text-slate-500">{text}</p>;

/** Stock changes with who made them and when. */
function ChangeList({ entries, empty }: { entries: StockHistoryEntry[]; empty: string }) {
  if (entries.length === 0) return <Empty text={empty} />;
  return (
    <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
      {entries.map((e) => {
        // A new or deleted batch lists every field; only the quantity matters at a glance.
        const shown =
          e.action === "added" || e.action === "deleted" ? e.changes.filter((c) => c.field === "quantity") : e.changes;
        return (
          <li key={e.id} className="flex flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-start sm:justify-between sm:gap-4">
            <div className="min-w-0">
              <p className="font-medium text-slate-900">{e.medicineName}</p>
              <p className="font-mono text-xs text-slate-500">{e.batchNo}</p>
              <ul className="mt-1 space-y-0.5">
                {shown.map((c) => (
                  <Change key={c.field} change={c} />
                ))}
              </ul>
            </div>
            <p className="shrink-0 text-xs text-slate-500 sm:text-right">
              <span className="font-medium text-slate-800">{e.userName}</span>
              <span className="block">{e.userLogin}</span>
              <span className="block">{time(e.createdAt)}</span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}

function Report({ r }: { r: DailyReport }) {
  const tiles = [
    { label: "Bills", value: n(r.billCount) },
    { label: "Billed amount", value: formatPrice(r.billTotal) },
    { label: "Medicine units sold", value: n(r.unitsSold) },
    { label: "New stock units", value: n(newStockUnits(r)) },
  ];

  return (
    <div className="mt-5 space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-xl bg-slate-50 px-4 py-3">
            <p className="text-xs text-slate-500">{t.label}</p>
            <p className="mt-0.5 text-xl font-bold tabular-nums text-slate-900">{t.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Billing" count={r.billCount}>
          {r.billCount === 0 ? (
            <Empty text="No bills on this day" />
          ) : (
            <div className="space-y-4 p-4 text-sm">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Payment</p>
                <ul className="mt-1.5 flex flex-wrap gap-2">
                  {r.paymentModes.map((p) => (
                    <li key={p.mode} className="rounded-lg bg-brand-50 px-3 py-1.5 text-brand-800">
                      {p.mode}: <span className="font-semibold tabular-nums">{formatPrice(p.total)}</span>
                      <span className="text-brand-600"> · {p.count} bill{p.count === 1 ? "" : "s"}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {r.charges.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Hospital charges</p>
                  <ul className="mt-1.5 space-y-1">
                    {r.charges.map((c) => (
                      <li key={c.category} className="flex justify-between gap-4">
                        <span className="text-slate-700">{c.category}</span>
                        <span className="tabular-nums text-slate-900">{formatPrice(c.total)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Medicines sold</p>
                {r.medicinesSold.length === 0 ? (
                  <p className="mt-1.5 text-slate-500">No medicines sold</p>
                ) : (
                  <ul className="mt-1.5 max-h-56 space-y-1 overflow-y-auto pr-1">
                    {r.medicinesSold.map((m) => (
                      <li key={`${m.name}|${m.batchNo}`} className="flex justify-between gap-4">
                        <span className="min-w-0 truncate text-slate-700">
                          {m.name} <span className="font-mono text-xs text-slate-400">{m.batchNo}</span>
                        </span>
                        <span className="shrink-0 tabular-nums text-slate-900">
                          {n(m.units)} · {formatPrice(m.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </Section>

        <Section title="Staff activity" count={r.people.length}>
          {r.people.length === 0 ? (
            <Empty text="No stock activity recorded on this day" />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="text-left text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-2 font-medium">Person</th>
                    <th className="px-2 py-2 text-right font-medium">Bills</th>
                    <th className="px-2 py-2 text-right font-medium">Units sold</th>
                    <th className="px-2 py-2 text-right font-medium">New batches</th>
                    <th className="px-2 py-2 text-right font-medium">Restocked</th>
                    <th className="px-2 py-2 text-right font-medium">Edited</th>
                    <th className="px-4 py-2 text-right font-medium">Deleted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {r.people.map((p) => (
                    <tr key={p.userLogin}>
                      <td className="px-4 py-2">
                        <span className="font-medium text-slate-900">{p.userName}</span>
                        <span className="block text-xs text-slate-500">{p.userLogin}</span>
                      </td>
                      <td className="px-2 py-2 text-right">{p.bills}</td>
                      <td className="px-2 py-2 text-right">{p.unitsSold}</td>
                      <td className="px-2 py-2 text-right">{p.added}</td>
                      <td className="px-2 py-2 text-right">{p.restocked}</td>
                      <td className="px-2 py-2 text-right">{p.edited}</td>
                      <td className="px-4 py-2 text-right">{p.deleted}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">
                Bills counts bills with medicines; bills with only hospital charges aren&apos;t linked to a person.
              </p>
            </div>
          )}
        </Section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="New stock: new batches entered" count={r.newBatches.length}>
          <ChangeList entries={r.newBatches} empty="No new batches entered" />
        </Section>
        <Section title="New stock: added to existing batches" count={r.restocked.length}>
          <ChangeList entries={r.restocked} empty="No quantity added to existing batches" />
        </Section>
        <Section title="Other edits to existing stock" count={r.edited.length}>
          <ChangeList entries={r.edited} empty="No other edits" />
        </Section>
        <Section title="Deleted batches" count={r.deleted.length}>
          <ChangeList entries={r.deleted} empty="No batches deleted" />
        </Section>
        <Section title="Bills edited" count={r.billEdits.length}>
          {r.billEdits.length === 0 ? (
            <Empty text="No bills edited" />
          ) : (
            <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
              {r.billEdits.map((e) => (
                <li key={e.id} className="flex items-start justify-between gap-4 px-4 py-3 text-sm">
                  <div>
                    <p className="font-medium text-slate-900">
                      <span className="font-mono">{formatBillNo(e.billId)}</span> · edit {e.revision}
                    </p>
                    <p className="tabular-nums text-slate-600">
                      {formatPrice(e.totalBefore)} → <span className="font-semibold text-slate-900">{formatPrice(e.totalAfter)}</span>
                    </p>
                  </div>
                  <p className="shrink-0 text-right text-xs text-slate-500">
                    <span className="font-medium text-slate-800">{e.editedByName}</span>
                    <span className="block">{e.editedByLogin}</span>
                    <span className="block">{time(e.createdAt)}</span>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </div>
  );
}

const downloadButton =
  "inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60";

/** Dashboard card: pick a day, press "Check details", and the day's report appears in the card. */
export default function DailyReportCard() {
  const [day, setDay] = useState(today);
  const [report, setReport] = useState<DailyReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const savePdf = async () => {
    if (!report) return;
    setSaving(true);
    try {
      await downloadDailyReportPdf(report);
    } catch (e) {
      setError(`Couldn't create the PDF: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  const check = async () => {
    setBusy(true);
    setError(null);
    try {
      setReport(await reportsApi.daily(day));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-8 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <Icon d="M8 7V3m8 4V3M4 11h16M5 5h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1z" className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Daily report</h2>
            <p className="text-sm text-slate-500">Bills, new stock and stock edits for one day, with who made each change</p>
          </div>
        </div>
        <div className="flex items-end gap-2">
          <label className="text-sm">
            <span className="mb-1 block text-xs font-medium text-slate-600">Date</span>
            <input
              type="date"
              value={day}
              max={today()}
              onChange={(e) => setDay(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-500"
            />
          </label>
          <button
            onClick={check}
            disabled={busy || !day}
            className="rounded-lg bg-linear-to-b from-brand-500 to-brand-600 px-4 py-2 text-sm font-medium text-white shadow-md shadow-brand-600/25 hover:from-brand-600 hover:to-brand-700 disabled:opacity-60"
          >
            {busy ? "Checking…" : "Check details"}
          </button>
        </div>
      </div>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {report ? (
        <>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium text-slate-700">Report for {formatDate(report.date)}</p>
            <div className="flex gap-2">
              <button onClick={savePdf} disabled={saving} className={downloadButton}>
                <Icon d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14" className="h-4 w-4" />
                {saving ? "Preparing…" : "Download PDF"}
              </button>
              <button onClick={() => downloadDailyReportCsv(report)} className={downloadButton}>
                <Icon d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14" className="h-4 w-4" />
                Download Excel (CSV)
              </button>
            </div>
          </div>
          <Report r={report} />
        </>
      ) : (
        !error && (
          <p className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
            Pick a date and press <span className="font-medium text-slate-700">Check details</span> to see that day&apos;s report.
          </p>
        )
      )}
    </section>
  );
}
