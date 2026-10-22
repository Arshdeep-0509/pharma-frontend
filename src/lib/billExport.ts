import { business } from "@/lib/business";
import { Bill, formatBillNo } from "@/lib/medicines";

const A4 = { w: 210, h: 297 }; // mm

/**
 * Renders the on-screen bill sheet (template included) to an A4 PDF.
 * Libraries are loaded on demand so they don't weigh down normal page loads.
 */
export async function downloadBillPdf(sheet: HTMLElement, bill: Bill) {
  const [{ toJpeg }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
  const image = await toJpeg(sheet, { quality: 0.95, pixelRatio: 2, backgroundColor: "#ffffff" });

  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const { width, height } = pdf.getImageProperties(image);
  const imgH = (height * A4.w) / width;
  // A long bill renders taller than one page; shift the same image up a page at a time.
  for (let offset = 0; offset < imgH - 1; offset += A4.h) {
    if (offset > 0) pdf.addPage();
    pdf.addImage(image, "JPEG", 0, -offset, A4.w, imgH);
  }
  pdf.save(`${formatBillNo(bill.id)}.pdf`);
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
    ["Age/Gender", ageGender],
    ["Doctor Name", bill.doctorName],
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
    ["", "", "", "", "", "Total", bill.total.toFixed(2)],
  ];

  // BOM so Excel opens the file as UTF-8 (₹, names with accents).
  const csv = "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `${formatBillNo(bill.id)}.csv` });
  a.click();
  URL.revokeObjectURL(url);
}
