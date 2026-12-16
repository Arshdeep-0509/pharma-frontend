"use client";

import { Fragment, useMemo, useState } from "react";
import { Icon } from "@/components/Sidebar";
import { labReportsApi } from "@/lib/api";
import {
  LAB_PACKAGES,
  LAB_TESTS,
  LabCharge,
  LabReport,
  LabResult,
  LabTest,
  blankResults,
  flagFor,
  testByCode,
  testChargeName,
} from "@/lib/labTests";
import { Gender, formatPrice } from "@/lib/medicines";

const field =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-500";

const nowLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};
const toLocal = (iso: string) => {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

type Selected = { code: string; shortName: string; fullName: string; department?: string | null; sampleType?: string | null; comments: string[] };

/**
 * Create or edit a lab report: patient details, choose tests or packages (prices editable),
 * then enter the readings. Readings can be left blank and filled in later via Edit.
 */
export default function LabReportForm({
  initial,
  onSaved,
  onCancel,
}: {
  initial?: LabReport;
  onSaved: (report: LabReport) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.patientName ?? "");
  const [age, setAge] = useState(initial?.patientAge != null ? String(initial.patientAge) : "");
  const [gender, setGender] = useState<Gender | "">(initial?.patientGender ?? "");
  const [phone, setPhone] = useState(initial?.patientPhone ?? "");
  const [doctor, setDoctor] = useState(initial?.doctorName ?? "");
  const [collected, setCollected] = useState(initial?.collectedAt ? toLocal(initial.collectedAt) : nowLocal());

  // Tests on the report, in order, with their readings.
  const [tests, setTests] = useState<Selected[]>(
    () =>
      initial?.tests.map((t) => ({
        code: t.code,
        shortName: t.shortName,
        fullName: t.fullName,
        department: t.department,
        sampleType: t.sampleType,
        comments: t.comments,
      })) ?? [],
  );
  const [results, setResults] = useState<Record<string, LabResult[]>>(() =>
    Object.fromEntries(initial?.tests.map((t) => [t.code, t.results]) ?? []),
  );

  // Packages and per-test prices (strings so the inputs can be edited freely).
  const [packages, setPackages] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const p of LAB_PACKAGES) {
      const c = initial?.charges.find((x) => x.name === p.name);
      if (c) out[p.code] = String(c.amount);
    }
    return out;
  });
  const [prices, setPrices] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const t of initial?.tests ?? []) {
      const c = initial?.charges.find((x) => x.name === testChargeName(t));
      if (c) out[t.code] = String(c.amount);
    }
    return out;
  });

  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const g = gender || null;
  const selectedCodes = useMemo(() => new Set(tests.map((t) => t.code)), [tests]);
  const coveredByPackage = useMemo(() => {
    const set = new Set<string>();
    for (const p of LAB_PACKAGES) if (p.code in packages) p.tests.forEach((c) => set.add(c));
    return set;
  }, [packages]);

  const addTest = (code: string) => {
    const def = testByCode.get(code);
    if (!def || selectedCodes.has(code)) return;
    setTests((ts) => [
      ...ts,
      { code, shortName: def.shortName, fullName: def.fullName, department: def.department, sampleType: def.sampleType, comments: def.comments ?? [] },
    ]);
    setResults((r) => (r[code] ? r : { ...r, [code]: blankResults(def, g) }));
    setPrices((p) => (code in p ? p : { ...p, [code]: String(def.price) }));
  };
  const removeTest = (code: string) => setTests((ts) => ts.filter((t) => t.code !== code));
  const toggleTest = (code: string) => (selectedCodes.has(code) ? removeTest(code) : addTest(code));

  const togglePackage = (code: string) => {
    const pkg = LAB_PACKAGES.find((p) => p.code === code)!;
    if (code in packages) {
      const rest = Object.fromEntries(Object.entries(packages).filter(([k]) => k !== code));
      const stillCovered = new Set(LAB_PACKAGES.filter((p) => p.code in rest).flatMap((p) => p.tests));
      setPackages(rest);
      setTests((ts) => ts.filter((t) => !pkg.tests.includes(t.code) || stillCovered.has(t.code)));
    } else {
      setPackages((p) => ({ ...p, [code]: String(pkg.price) }));
      pkg.tests.forEach(addTest);
    }
  };

  const setValue = (code: string, idx: number, value: string) =>
    setResults((r) => ({ ...r, [code]: r[code].map((row, i) => (i === idx ? { ...row, value } : row)) }));

  const charges: LabCharge[] = useMemo(() => {
    const lines: LabCharge[] = [];
    for (const p of LAB_PACKAGES) if (p.code in packages) lines.push({ name: p.name, amount: Number(packages[p.code]) || 0 });
    for (const t of tests)
      if (!coveredByPackage.has(t.code)) lines.push({ name: testChargeName(t), amount: Number(prices[t.code]) || 0 });
    return lines;
  }, [packages, prices, tests, coveredByPackage]);
  const total = charges.reduce((s, c) => s + c.amount, 0);

  const filtered = LAB_TESTS.filter((t) => {
    const q = query.trim().toLowerCase();
    return !q || t.shortName.toLowerCase().includes(q) || t.fullName.toLowerCase().includes(q);
  });

  const save = async () => {
    setError(null);
    if (!name.trim()) return setError("Enter the patient's name.");
    if (tests.length === 0) return setError("Choose at least one test.");
    const payload: LabTest[] = tests.map((t) => {
      const def = testByCode.get(t.code);
      return {
        ...t,
        results: (results[t.code] ?? []).map((r) => {
          // Re-apply the reference range for the patient's gender and flag out-of-range readings.
          const p = def?.params.find((x) => x.name === r.name);
          const reference = p ? (g === "F" && p.refF) || p.ref || null : r.reference;
          return { ...r, value: r.value.trim(), reference, flag: def ? flagFor(def, r.name, r.value, g) : r.flag ?? null };
        }),
      };
    });
    setBusy(true);
    try {
      const input = {
        patientName: name.trim(),
        patientAge: age ? Number(age) : null,
        patientGender: g,
        patientPhone: phone.trim() || null,
        doctorName: doctor.trim() || null,
        collectedAt: collected ? new Date(collected).toISOString() : null,
        tests: payload,
        charges,
      };
      onSaved(initial ? await labReportsApi.update(initial.id, input) : await labReportsApi.create(input));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  const card = "rounded-2xl border border-slate-200/80 bg-white shadow-sm";
  const label = "mb-1 block text-xs font-medium text-slate-600";

  return (
    <div className="space-y-6">
      {/* Patient */}
      <section className={card}>
        <header className="border-b border-slate-100 px-5 py-3">
          <h2 className="font-semibold text-slate-900">1. Patient details</h2>
        </header>
        <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2 lg:col-span-1">
            <label className={label}>Patient name *</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className={field} placeholder="e.g. Mr. Ravi Kumar" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={label}>Age</label>
              <input type="number" min={0} max={150} value={age} onChange={(e) => setAge(e.target.value)} className={field} />
            </div>
            <div>
              <label className={label}>Gender</label>
              <select value={gender} onChange={(e) => setGender(e.target.value as Gender | "")} className={field}>
                <option value="">—</option>
                <option value="M">Male</option>
                <option value="F">Female</option>
                <option value="O">Other</option>
              </select>
            </div>
          </div>
          <div>
            <label className={label}>Phone number</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className={field} inputMode="tel" />
          </div>
          <div>
            <label className={label}>Referred by (doctor)</label>
            <input value={doctor} onChange={(e) => setDoctor(e.target.value)} className={field} placeholder="e.g. Dr Prabhu Kumar" />
          </div>
          <div>
            <label className={label}>Sample collected on</label>
            <input type="datetime-local" value={collected} onChange={(e) => setCollected(e.target.value)} className={field} />
          </div>
        </div>
      </section>

      {/* Tests */}
      <section className={card}>
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
          <h2 className="font-semibold text-slate-900">2. Choose lab tests</h2>
          <p className="text-xs text-slate-500">Prices are defaults — change them for this patient if needed</p>
        </header>

        <div className="grid gap-3 p-5 md:grid-cols-2">
          {LAB_PACKAGES.map((p) => {
            const on = p.code in packages;
            return (
              <div
                key={p.code}
                className={`rounded-xl border p-4 transition-colors ${on ? "border-brand-300 bg-brand-50/60" : "border-slate-200"}`}
              >
                <label className="flex cursor-pointer items-start gap-3">
                  <input type="checkbox" checked={on} onChange={() => togglePackage(p.code)} className="mt-1 h-4 w-4 accent-brand-600" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-slate-900">{p.name}</span>
                    <span className="block text-xs text-slate-500">
                      {p.tests.map((c) => testByCode.get(c)?.shortName ?? c).join(", ")}
                    </span>
                  </span>
                </label>
                <div className="mt-3 flex items-center justify-end gap-2 text-sm">
                  <span className="text-slate-500">₹</span>
                  <input
                    type="number"
                    min={0}
                    value={on ? packages[p.code] : p.price}
                    disabled={!on}
                    onChange={(e) => setPackages((s) => ({ ...s, [p.code]: e.target.value }))}
                    className="w-28 rounded-lg border border-slate-300 px-2 py-1 text-right tabular-nums disabled:bg-slate-50 disabled:text-slate-400"
                    aria-label={`${p.name} price`}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="border-t border-slate-100 px-5 pt-4">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tests…"
            className={`${field} max-w-xs`}
          />
        </div>
        <div className="grid gap-2 p-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((t) => {
            const on = selectedCodes.has(t.code);
            const inPkg = coveredByPackage.has(t.code);
            return (
              <div
                key={t.code}
                className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${on ? "border-brand-300 bg-brand-50/60" : "border-slate-200"}`}
              >
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => toggleTest(t.code)}
                  disabled={inPkg}
                  className="h-4 w-4 accent-brand-600"
                  aria-label={t.fullName}
                />
                <button type="button" onClick={() => !inPkg && toggleTest(t.code)} className="min-w-0 flex-1 text-left">
                  <span className="block truncate text-sm font-medium text-slate-900">{t.shortName}</span>
                  <span className="block truncate text-xs text-slate-500">{t.fullName}</span>
                </button>
                {inPkg ? (
                  <span className="text-xs font-medium text-brand-700">In package</span>
                ) : (
                  <span className="flex items-center gap-1 text-sm">
                    <span className="text-slate-400">₹</span>
                    <input
                      type="number"
                      min={0}
                      value={prices[t.code] ?? t.price}
                      onChange={(e) => setPrices((s) => ({ ...s, [t.code]: e.target.value }))}
                      className="w-20 rounded-md border border-slate-300 px-1.5 py-0.5 text-right tabular-nums"
                      aria-label={`${t.shortName} price`}
                    />
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Readings */}
      <section className={card}>
        <header className="border-b border-slate-100 px-5 py-3">
          <h2 className="font-semibold text-slate-900">3. Enter readings</h2>
          <p className="text-xs text-slate-500">
            Values outside the reference range are flagged High / Low and printed in bold. You can save now and fill readings later.
          </p>
        </header>
        {tests.length === 0 && <p className="px-5 py-10 text-center text-sm text-slate-500">Choose tests above to enter readings.</p>}
        <div className="divide-y divide-slate-100">
          {tests.map((t) => {
            const def = testByCode.get(t.code);
            const rows = results[t.code] ?? [];
            return (
              <div key={t.code} className="px-5 py-4">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {t.shortName} <span className="font-normal text-slate-500">— {t.fullName}</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {[t.department, t.sampleType].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  {!coveredByPackage.has(t.code) && (
                    <button
                      onClick={() => removeTest(t.code)}
                      className="rounded-md px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="text-left text-xs text-slate-500">
                      <tr>
                        <th className="py-1 pr-3 font-medium">Test</th>
                        <th className="py-1 pr-3 font-medium">Result</th>
                        <th className="py-1 pr-3 font-medium">Unit</th>
                        <th className="py-1 font-medium">Reference</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, idx) => {
                        const p = def?.params.find((x) => x.name === r.name);
                        const ref = p ? (g === "F" && p.refF) || p.ref : r.reference;
                        const flag = def ? flagFor(def, r.name, r.value, g) : r.flag;
                        const listId = p?.options ? `opt-${t.code}-${idx}` : undefined;
                        const newSection = r.section && r.section !== rows[idx - 1]?.section;
                        return (
                          <Fragment key={idx}>
                            {newSection && (
                              <tr>
                                <td colSpan={4} className="pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                  {r.section}
                                </td>
                              </tr>
                            )}
                            <tr className="align-top">
                              <td className="py-1 pr-3 text-slate-800">{r.name}</td>
                              <td className="py-1 pr-3">
                                <div className="flex items-center gap-2">
                                  <input
                                    value={r.value}
                                    onChange={(e) => setValue(t.code, idx, e.target.value)}
                                    list={listId}
                                    className={`w-40 rounded-md border px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-brand-500 ${
                                      flag ? "border-amber-400 bg-amber-50 font-semibold" : "border-slate-300"
                                    }`}
                                    aria-label={`${r.name} result`}
                                  />
                                  {listId && (
                                    <datalist id={listId}>
                                      {p!.options!.map((o) => (
                                        <option key={o} value={o} />
                                      ))}
                                    </datalist>
                                  )}
                                  {flag && (
                                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                      {flag === "H" ? "HIGH" : "LOW"}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-1 pr-3 text-slate-500">{r.unit ?? ""}</td>
                              <td className="whitespace-pre-line py-1 text-xs text-slate-500">{ref ?? ""}</td>
                            </tr>
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Summary */}
      <section className={`${card} p-5`}>
        <div className="space-y-1 text-sm">
          {charges.map((c) => (
            <div key={c.name} className="flex justify-between gap-4">
              <span className="text-slate-600">{c.name}</span>
              <span className="tabular-nums text-slate-900">{formatPrice(c.amount)}</span>
            </div>
          ))}
          <div className="flex justify-between gap-4 border-t border-slate-100 pt-2 text-base font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{formatPrice(total)}</span>
          </div>
        </div>
        {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <div className="mt-5 flex justify-end gap-3">
          <button
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            onClick={save}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg bg-linear-to-b from-brand-500 to-brand-600 px-5 py-2 text-sm font-medium text-white shadow-md shadow-brand-600/25 hover:from-brand-600 hover:to-brand-700 disabled:opacity-60"
          >
            <Icon d="M5 13l4 4L19 7" className="h-4 w-4" />
            {busy ? "Saving…" : initial ? "Save changes" : "Create lab report"}
          </button>
        </div>
      </section>
    </div>
  );
}
