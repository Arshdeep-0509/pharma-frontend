import { business } from "@/lib/business";
import { downloadCsv } from "@/lib/billExport";
import { DailyReport, StockChange, StockHistoryEntry, formatBillNo, formatDate } from "@/lib/medicines";

/** Units of new stock: whole new batches plus quantity added to existing ones. */
export function newStockUnits(r: DailyReport) {
  return [...r.newBatches, ...r.restocked].reduce((sum, e) => {
    const q = e.changes.find((c) => c.field === "quantity");
    return sum + (q ? Number(q.new ?? 0) - Number(q.old ?? 0) : 0);
  }, 0);
}

// The PDF's built-in font has no ₹ or →, so the PDF uses "Rs." and "->"; the CSV keeps both.
type Style = { money: (n: number) => string; arrow: string };
const pdfStyle: Style = {
  money: (n) => `Rs. ${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
  arrow: "->",
};
const csvStyle: Style = { money: (n) => n.toFixed(2), arrow: "→" };

const fieldLabels: Record<StockChange["field"], string> = {
  name: "Name",
  batch_no: "Batch no.",
  expiry_date: "Expiry",
  price: "Price",
  quantity: "Quantity",
};

function value(field: StockChange["field"], v: string | number | null, s: Style) {
  if (v === null) return "-";
  if (field === "price") return s.money(Number(v));
  if (field === "expiry_date") return formatDate(String(v));
  return String(v);
}

/** "Quantity: 40 -> 70 (+30); Price: ..." As on screen, new and deleted batches show quantity only. */
function describe(e: StockHistoryEntry, s: Style) {
  const changes =
    e.action === "added" || e.action === "deleted" ? e.changes.filter((c) => c.field === "quantity") : e.changes;
  return changes
    .map((c) => {
      const label = fieldLabels[c.field];
      if (c.old === null) return `${label}: ${value(c.field, c.new, s)}`; // new batch
      if (c.new === null) return `${label} was ${value(c.field, c.old, s)}`; // deleted batch
      const diff = c.field === "quantity" && c.old !== null && c.new !== null ? Number(c.new) - Number(c.old) : 0;
      const tail = diff ? ` (${diff > 0 ? "+" : ""}${diff})` : "";
      return `${label}: ${value(c.field, c.old, s)} ${s.arrow} ${value(c.field, c.new, s)}${tail}`;
    })
    .join("; ");
}

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

type Table = { title: string; head: string[]; rows: (string | number)[][]; widths: number[]; right?: number[] };

/** The report as titled tables, shared by the PDF and the CSV. */
function tables(r: DailyReport, s: Style): Table[] {
  const changeTable = (title: string, entries: StockHistoryEntry[]): Table => ({
    title: `${title} (${entries.length})`,
    head: ["Time", "Medicine", "Batch", "Change", "By"],
    rows: entries.map((e) => [time(e.createdAt), e.medicineName, e.batchNo, describe(e, s), `${e.userName} (${e.userLogin})`]),
    widths: [16, 38, 24, 62, 42],
  });
  return [
    {
      title: "Summary",
      head: ["", ""],
      rows: [
        ["Bills", r.billCount],
        ["Billed amount", s.money(r.billTotal)],
        ["Medicine units sold", r.unitsSold],
        ["New stock units", newStockUnits(r)],
      ],
      widths: [60, 60],
      right: [1],
    },
    {
      title: "Payment",
      head: ["Mode", "Bills", "Amount"],
      rows: r.paymentModes.map((p) => [p.mode, p.count, s.money(p.total)]),
      widths: [60, 30, 40],
      right: [1, 2],
    },
    {
      title: "Hospital charges",
      head: ["Category", "Amount"],
      rows: r.charges.map((c) => [c.category, s.money(c.total)]),
      widths: [60, 40],
      right: [1],
    },
    {
      title: `Medicines sold (${r.medicinesSold.length})`,
      head: ["Medicine", "Batch", "Units", "Amount"],
      rows: r.medicinesSold.map((m) => [m.name, m.batchNo, m.units, s.money(m.amount)]),
      widths: [80, 40, 22, 40],
      right: [2, 3],
    },
    {
      title: "Staff activity",
      head: ["Person", "Bills", "Units sold", "New batches", "Restocked", "Edited", "Deleted"],
      rows: r.people.map((p) => [
        `${p.userName} (${p.userLogin})`,
        p.bills,
        p.unitsSold,
        p.added,
        p.restocked,
        p.edited,
        p.deleted,
      ]),
      widths: [62, 18, 20, 22, 20, 18, 22],
      right: [1, 2, 3, 4, 5, 6],
    },
    changeTable("New stock: new batches entered", r.newBatches),
    changeTable("New stock: added to existing batches", r.restocked),
    changeTable("Other edits to existing stock", r.edited),
    changeTable("Deleted batches", r.deleted),
    {
      title: `Bills edited (${r.billEdits.length})`,
      head: ["Time", "Bill", "Edit", "Total before", "Total after", "By"],
      rows: r.billEdits.map((e) => [
        time(e.createdAt),
        formatBillNo(e.billId),
        e.revision,
        s.money(e.totalBefore),
        s.money(e.totalAfter),
        `${e.editedByName} (${e.editedByLogin})`,
      ]),
      widths: [16, 26, 12, 30, 30, 68],
      right: [2, 3, 4],
    },
  ];
}

const fileName = (r: DailyReport, ext: string) => `daily-report-${r.date}.${ext}`;
const NOTE = "Bills per person count bills with medicines; bills with only hospital charges aren't linked to a person.";

export function downloadDailyReportCsv(r: DailyReport) {
  const rows: (string | number)[][] = [[business.footer.name], ["Daily report", formatDate(r.date)]];
  for (const t of tables(r, csvStyle)) {
    rows.push([], [t.title]);
    if (t.head.some(Boolean)) rows.push(t.head);
    rows.push(...(t.rows.length ? t.rows : [["None"]]));
  }
  rows.push([], [NOTE]);
  downloadCsv(rows, fileName(r, "csv"));
}

export async function downloadDailyReportPdf(r: DailyReport) {
  const { jsPDF } = await import("jspdf"); // loaded on demand, as for bills
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const M = 14; // page margin
  const bottom = 297 - M;
  const line = 4.2; // text line height at 8.5pt
  let y = M;

  const ensure = (h: number) => {
    if (y + h > bottom) {
      pdf.addPage();
      y = M;
    }
  };

  pdf.setFont("helvetica", "bold").setFontSize(13).text(business.footer.name, M, y + 4);
  y += 10;
  pdf.setFontSize(16).text(`Daily report: ${formatDate(r.date)}`, M, y + 4);
  y += 8;
  pdf
    .setFont("helvetica", "normal")
    .setFontSize(8.5)
    .setTextColor(100)
    .text(`Downloaded ${new Date().toLocaleString("en-IN")}. Times are India time.`, M, y + 2);
  pdf.setTextColor(0);
  y += 8;

  for (const t of tables(r, pdfStyle)) {
    const x0 = t.widths.reduce<number[]>((xs, w, i) => [...xs, (xs[i - 1] ?? M) + (i ? t.widths[i - 1] : 0)], []);
    const cell = (text: string | number, i: number, rowY: number) => {
      const lines: string[] = pdf.splitTextToSize(String(text), t.widths[i] - 2);
      const right = t.right?.includes(i);
      lines.forEach((l, k) =>
        pdf.text(l, right ? x0[i] + t.widths[i] - 1 : x0[i] + 1, rowY + 3.2 + k * line, { align: right ? "right" : "left" }),
      );
    };
    const height = (row: (string | number)[]) =>
      Math.max(...row.map((c, i) => (pdf.splitTextToSize(String(c), t.widths[i] - 2) as string[]).length)) * line + 1.5;
    const header = () => {
      if (!t.head.some(Boolean)) return;
      pdf.setFont("helvetica", "bold").setFillColor(241, 245, 249);
      pdf.rect(M, y, t.widths.reduce((a, b) => a + b), line + 1.5, "F");
      t.head.forEach((h, i) => cell(h, i, y));
      pdf.setFont("helvetica", "normal");
      y += line + 1.5;
    };

    ensure(16); // keep a title with at least its header and first row
    pdf.setFont("helvetica", "bold").setFontSize(11).text(t.title, M, y + 4);
    pdf.setFontSize(8.5).setFont("helvetica", "normal");
    y += 7;
    if (t.rows.length === 0) {
      pdf.setTextColor(100).text("None", M + 1, y + 3);
      pdf.setTextColor(0);
      y += 9;
      continue;
    }
    header();
    for (const row of t.rows) {
      const h = height(row);
      if (y + h > bottom) {
        pdf.addPage();
        y = M;
        header(); // repeat the column names on the new page
      }
      row.forEach((c, i) => cell(c, i, y));
      pdf.setDrawColor(226, 232, 240).line(M, y + h, M + t.widths.reduce((a, b) => a + b), y + h);
      y += h;
    }
    y += 6;
  }

  ensure(8);
  pdf.setTextColor(100).text(NOTE, M, y + 3);

  const pages = pdf.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    pdf.setPage(p).setFontSize(8).setTextColor(120);
    pdf.text(`Page ${p} of ${pages}`, 210 - M, 297 - 6, { align: "right" });
  }
  pdf.save(fileName(r, "pdf"));
}
