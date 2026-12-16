"use client";

import Image from "next/image";
import { Fragment, useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { Icon } from "@/components/Sidebar";
import { downloadSheetsPdf } from "@/lib/billExport";
import { business } from "@/lib/business";
import { LabReport, LabTest, formatReportNo, genderLabel } from "@/lib/labTests";
import { formatPrice } from "@/lib/medicines";

type PrintMode = "template" | "plain";

const pad2 = (n: number) => String(n).padStart(2, "0");
const dateTime = (iso: string | null | undefined) => {
  if (!iso) return "";
  const d = new Date(iso);
  return `${pad2(d.getDate())}-${pad2(d.getMonth() + 1)}-${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

const icons = {
  download: "M12 4v12m0 0l-4-4m4 4l4-4M5 20h14",
  print: "M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z",
  report: "M9 3h6l1 2h3v16H5V5h3l1-2zM9 12h6M9 16h4",
  close: "M6 6l12 12M18 6L6 18",
};

/**
 * Lab report viewer: one A4 sheet per test, each with the letterhead, patient details and
 * footer (the same layout as the bills). Prints or saves as a multi-page PDF.
 */
export default function LabReportViewer({ report, onClose }: { report: LabReport; onClose: () => void }) {
  const sheetsRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(0.6);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [printMode, setPrintMode] = useState<PrintMode>("template");
  const [exportError, setExportError] = useState<string | null>(null);
  const changeZoom = (step: number) => setZoom((z) => Math.min(1, Math.max(0.3, Math.round((z + step) * 100) / 100)));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const print = (mode: PrintMode) => {
    flushSync(() => setPrintMode(mode));
    window.print();
  };

  const savePdf = async () => {
    if (!sheetsRef.current) return;
    flushSync(() => setPdfBusy(true));
    setExportError(null);
    try {
      const sheets = Array.from(sheetsRef.current.querySelectorAll<HTMLElement>(".lab-sheet"));
      await downloadSheetsPdf(sheets, `${formatReportNo(report.id)}.pdf`);
    } catch {
      setExportError("Couldn't create the PDF. Please try again.");
    } finally {
      setPdfBusy(false);
    }
  };

  const btn =
    "inline-flex h-9 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-60";
  const iconBtn =
    "flex h-9 w-9 items-center justify-center text-slate-600 hover:bg-slate-100 disabled:text-slate-300 disabled:hover:bg-transparent";

  return createPortal(
    <div
      data-print={printMode}
      role="dialog"
      aria-modal="true"
      aria-label={`Lab report ${formatReportNo(report.id)}`}
      className="print-root fixed inset-0 z-50 flex flex-col bg-slate-900/60 backdrop-blur-sm print:static print:block print:bg-transparent print:backdrop-blur-none"
    >
      <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 shadow-sm sm:px-6 print:hidden">
        <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-50 text-accent-700 sm:flex">
          <Icon d={icons.report} className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-slate-900">Lab report {formatReportNo(report.id)}</p>
          <p className="truncate text-xs text-slate-500">
            {[report.patientName, `${report.tests.length} test${report.tests.length === 1 ? "" : "s"}`, formatPrice(report.total)].join(" · ")}
          </p>
        </div>

        <div className="hidden items-center overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm md:flex">
          <button onClick={() => changeZoom(-0.1)} disabled={zoom <= 0.3} aria-label="Zoom out" className={iconBtn}>
            <Icon d="M5 12h14" className="h-4 w-4" />
          </button>
          <span className="w-12 border-x border-slate-200 text-center text-xs font-medium leading-9 tabular-nums text-slate-700">
            {Math.round(zoom * 100)}%
          </span>
          <button onClick={() => changeZoom(0.1)} disabled={zoom >= 1} aria-label="Zoom in" className={iconBtn}>
            <Icon d="M12 5v14M5 12h14" className="h-4 w-4" />
          </button>
        </div>

        <button onClick={savePdf} disabled={pdfBusy} className={btn}>
          <Icon d={icons.download} className="h-4 w-4" />
          {pdfBusy ? "Preparing…" : "PDF"}
        </button>
        <button onClick={() => print("plain")} className={btn} title="Details and results only, for pre-printed letterhead paper">
          <Icon d={icons.print} className="h-4 w-4" />
          Print without template
        </button>
        <button
          onClick={() => print("template")}
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-linear-to-b from-brand-500 to-brand-600 px-3.5 text-sm font-medium text-white shadow-md shadow-brand-600/25 hover:from-brand-600 hover:to-brand-700"
        >
          <Icon d={icons.print} className="h-4 w-4" />
          Print
        </button>
        <button
          onClick={onClose}
          aria-label="Close"
          title="Close (Esc)"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
        >
          <Icon d={icons.close} className="h-5 w-5" />
        </button>
      </header>

      <div
        className="flex-1 overflow-auto px-4 py-8 print:overflow-visible print:p-0"
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        {exportError && (
          <p className="mx-auto mb-4 max-w-md rounded-lg bg-red-50 px-3 py-2 text-center text-sm text-red-700 print:hidden">
            {exportError}
          </p>
        )}
        <div ref={sheetsRef} className="mx-auto flex w-fit flex-col gap-6 print:block print:w-auto print:[zoom:1]!" style={{ zoom: pdfBusy ? 1 : zoom }}>
          {report.tests.map((test, i) => (
            <div
              key={`${test.code}-${i}`}
              className="rounded-sm shadow-2xl ring-1 ring-black/5 print:rounded-none print:shadow-none print:ring-0"
            >
              <TestSheet report={report} test={test} page={i + 1} pages={report.tests.length} />
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function TestSheet({ report, test, page, pages }: { report: LabReport; test: LabTest; page: number; pages: number }) {
  const ageGender = [report.patientAge != null ? `${report.patientAge} Y(s)` : "", genderLabel(report.patientGender)]
    .filter(Boolean)
    .join(" / ");
  const info: [string, string][] = [
    ["Name", report.patientName],
    ["Report No", formatReportNo(report.id)],
    ["Age / Gender", ageGender],
    ["Registered On", dateTime(report.createdAt)],
    ["Ref By", report.doctorName ?? ""],
    ["Collected On", dateTime(report.collectedAt ?? report.createdAt)],
    ["Phone", report.patientPhone ?? ""],
    ["Reported On", dateTime(report.updatedAt)],
    ["", ""],
    ["Sample Type", test.sampleType ?? ""],
  ];
  const hasUnits = test.results.some((r) => r.unit);
  const th = "border-y border-slate-500 px-2 py-1.5 text-left text-[11px] font-bold uppercase";

  return (
    <article className={`lab-sheet ${page < pages ? "lab-sheet-break" : ""} flex min-h-[297mm] w-[210mm] flex-col bg-white px-[12mm] py-[10mm] text-[12.5px] text-slate-900`}>
      {/* Letterhead */}
      <header className="bill-template flex items-center gap-5 border-b-2 border-slate-800 pb-3">
        <Image src={business.logo} alt={business.logoAlt} width={90} height={90} className="shrink-0" loading="eager" />
        <div>
          <p className="text-base font-bold leading-tight">{business.lab.name}</p>
          <p className="mt-0.5 text-xs font-semibold tracking-[0.2em] text-accent-700">{business.lab.subtitle}</p>
          <p className="mt-1">{business.lab.address}</p>
          <p>{business.lab.phone}</p>
        </div>
      </header>

      {/* Patient details */}
      <section className="mt-3 grid grid-cols-2 gap-x-8 gap-y-1 border-b border-slate-800 pb-3">
        {info.map(([label, value], idx) =>
          label ? (
            <p key={idx} className="grid grid-cols-[7.5rem_1fr]">
              <span className="font-semibold">{label}</span>
              <span>: {label === "Name" ? <span className="font-bold uppercase">{value}</span> : value}</span>
            </p>
          ) : (
            <span key={idx} />
          ),
        )}
      </section>

      {/* Test */}
      {test.department && (
        <p className="mt-4 text-center text-sm font-medium uppercase underline underline-offset-4">
          Department of {test.department}
        </p>
      )}
      <p className="mt-2 bg-accent-100 py-1 text-center text-sm font-bold uppercase text-accent-700 print:bg-accent-100">
        {test.fullName}
        {test.shortName && test.shortName !== test.fullName ? ` (${test.shortName})` : ""}
        {test.sampleType ? `, ${test.sampleType}` : ""}
      </p>

      <table className="mt-1 w-full border-collapse">
        <thead>
          <tr>
            <th className={`${th} w-[38%]`}>Test Name</th>
            <th className={th}>Result</th>
            {hasUnits && <th className={th}>Units</th>}
            <th className={th}>Biological Reference Interval</th>
          </tr>
        </thead>
        <tbody>
          {test.results.map((r, idx) => {
            const newSection = r.section && r.section !== test.results[idx - 1]?.section;
            return (
              <Fragment key={idx}>
                {newSection && (
                  <tr>
                    <td colSpan={hasUnits ? 4 : 3} className="px-2 pb-0.5 pt-3 font-bold underline underline-offset-2">
                      {r.section}
                    </td>
                  </tr>
                )}
                <tr className="break-inside-avoid align-top">
                  <td className="px-2 py-1.5">
                    {r.name}
                    {r.method && <span className="block text-[9.5px] italic text-slate-600">Method : {r.method}</span>}
                  </td>
                  <td className={`px-2 py-1.5 tabular-nums ${r.flag ? "font-bold" : ""}`}>
                    : {r.value}
                    {r.flag && <span className="ml-1 text-[10px]">({r.flag === "H" ? "High" : "Low"})</span>}
                  </td>
                  {hasUnits && <td className="px-2 py-1.5">{r.unit ?? ""}</td>}
                  <td className="whitespace-pre-line px-2 py-1.5 text-[11.5px]">{r.reference ?? ""}</td>
                </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>

      {test.comments.length > 0 && (
        <section className="mt-5 text-[11.5px]">
          <p className="font-semibold">Comments / Interpretation :</p>
          <ul className="mt-1 space-y-0.5">
            {test.comments.map((c, idx) => (
              <li key={idx}>- {c}</li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-6 text-center text-xs">*** End Of Report ***</p>

      <div className="mt-auto flex items-end justify-between pt-14 text-xs">
        <p className="w-48 border-t border-slate-500 pt-1 text-center font-semibold">{business.lab.checkedBy}</p>
        <p className="w-48 border-t border-slate-500 pt-1 text-center font-semibold">{business.lab.signedBy}</p>
      </div>

      <footer className="mt-4 text-center text-[11px]">
        <div className="bill-template border-t-2 border-slate-800 pt-2">
          <p className="font-bold">{business.footer.name}</p>
          <p>{business.footer.contact}</p>
        </div>
        <p className="mt-1 text-[10px] text-slate-500">
          Page {page} of {pages}
        </p>
      </footer>
    </article>
  );
}
