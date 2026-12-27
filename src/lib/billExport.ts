import { formatPatientId } from "@/lib/patients";
import { business } from "@/lib/business";
import { Bill, formatBillNo } from "@/lib/medicines";

const A4 = { w: 210, h: 297 }; // mm

/**
 * Renders the on-screen bill sheet (template included) to an A4 PDF.
 * Libraries are loaded on demand so they don't weigh down normal page loads.
 */
export async function downloadBillPdf(sheet: HTMLElement, bill: Bill) {
  await downloadSheetsPdf([sheet], `${formatBillNo(bill.id)}.pdf`);
}

/** Renders A4 sheets to one PDF; each sheet starts a new page (lab reports use one sheet per test). */
export async function downloadSheetsPdf(sheets: HTMLElement[], filename: string) {
  const [{ toJpeg }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  let first = true;
  for (const sheet of sheets) {
    const image = await toJpeg(sheet, { quality: 0.95, pixelRatio: 2, backgroundColor: "#ffffff" });
    const { width, height } = pdf.getImageProperties(image);
    const imgH = (height * A4.w) / width;
    // A sheet taller than one page is shifted up a page at a time.
    for (let offset = 0; offset < imgH - 1; offset += A4.h) {
      if (!first) pdf.addPage();
      first = false;
      pdf.addImage(image, "JPEG", 0, -offset, A4.w, imgH);
    }
  }
  pdf.save(filename);
}

const csvCell = (v: string | number | null | undefined) => {
  const s = v == null ? "" : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function downloadBillCsv(bill: Bill) {
  const d = new Date(bill.createdAt);
  const ageGender = [bill.patientAge != null ? `${bill.patientAge}Y` : "", bill.patientGender ?? ""]
    .filter(Boolean)
    .join("/");

  const rows: (string | number | null)[][] = [
    [`${business.name} ${business.tagline}`],
    ["Bill No", formatBillNo(bill.id)],
    ["Bill Date", d.toLocaleDateString("en-GB")],
    ["Patient Name", bill.customerName],
    ...(bill.patientId ? [["Patient ID", formatPatientId(bill.patientId)]] : []),
    ["Age/Gender", ageGender],
    ["Doctor Name", bill.doctorName],
    ...(bill.patientPhone ? [["Phone", bill.patientPhone]] : []),
    ...(bill.patientAddress ? [["Address", bill.patientAddress]] : []),
    ["Store", business.store],
    ["Payment Mode", bill.paymentMode],
    ["Bill Status", "PAID"],
    [],
    ["S.No", "Item Name", "Batch No", "Expiry", "Quantity", "MRP", "Total Amount"],
    ...bill.items.map((i, idx) => [
      idx + 1,
      i.name,
      i.batchNo,
      i.expiryDate,
      i.quantity,
      i.price.toFixed(2),
      (i.price * i.quantity).toFixed(2),
    ]),
    ...(bill.charges ?? []).map((c, idx) => [
      bill.items.length + idx + 1,
      `${c.category}: ${c.description}`,
      "",
      "",
      c.quantity,
      c.price.toFixed(2),
      (c.price * c.quantity).toFixed(2),
    ]),
    ...(bill.discount > 0
      ? [
          ["", "", "", "", "", "Subtotal", (bill.total + bill.discount).toFixed(2)],
          ["", "", "", "", "", "Discount", `-${bill.discount.toFixed(2)}`],
        ]
      : []),
    ["", "", "", "", "", "Total", bill.total.toFixed(2)],
  ];

  downloadCsv(rows, `${formatBillNo(bill.id)}.csv`);
}

/** Saves rows as a CSV file that Excel opens directly. */
export function downloadCsv(rows: (string | number | null)[][], filename: string) {
  // BOM so Excel opens the file as UTF-8 (₹, names with accents).
  const csv = "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}
