export type Medicine = {
  id: number;
  name: string;
  batchNo: string;
  expiryDate: string; // YYYY-MM-DD
  price: number; // per unit, INR
  quantity: number;
};

export type MedicineInput = Omit<Medicine, "id">;

export type StockStatus = "expired" | "expiring" | "low" | "out" | "ok";

export const LOW_STOCK_THRESHOLD = 50;
export const EXPIRY_WARNING_DAYS = 90;

const DAY_MS = 24 * 60 * 60 * 1000;

function parseDate(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function daysUntil(date: string, today = new Date()): number {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((parseDate(date).getTime() - start.getTime()) / DAY_MS);
}

export function getStatus(med: Medicine, today = new Date()): StockStatus {
  const days = daysUntil(med.expiryDate, today);
  if (days < 0) return "expired";
  if (med.quantity === 0) return "out";
  if (days <= EXPIRY_WARNING_DAYS) return "expiring";
  if (med.quantity < LOW_STOCK_THRESHOLD) return "low";
  return "ok";
}

export const statusMeta: Record<StockStatus, { label: string; className: string }> = {
  ok: { label: "In stock", className: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  low: { label: "Low stock", className: "bg-amber-50 text-amber-700 ring-amber-600/20" },
  out: { label: "Out of stock", className: "bg-slate-100 text-slate-700 ring-slate-500/20" },
  expiring: { label: "Expiring soon", className: "bg-orange-50 text-orange-700 ring-orange-600/20" },
  expired: { label: "Expired", className: "bg-red-50 text-red-700 ring-red-600/20" },
};

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
export const formatPrice = (n: number) => inr.format(n);

export function formatDate(date: string): string {
  return parseDate(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

import type { BillRevision } from "@/lib/notifications";

export type BillItem = {
  medicineId: number | null;
  name: string;
  batchNo: string;
  expiryDate: string | null;
  price: number;
  quantity: number;
};

export type Gender = "M" | "F" | "O";
export type PaymentMode = "Cash" | "UPI" | "Card";
export const PAYMENT_MODES: PaymentMode[] = ["Cash", "UPI", "Card"];

export type ChargeCategory = "Consultation" | "Lab" | "Nursing" | "Room" | "Other";

/** A non-medicine bill line (consultation, lab tests, nursing/bed, room, other). */
export type BillCharge = { category: ChargeCategory; description: string; price: number; quantity: number };

export type Bill = {
  id: number;
  customerName: string | null;
  patientAge: number | null;
  /** The hospital-wide patient; null on bills without a phone number. */
  patientId?: number | null;
  patientGender: Gender | null;
  doctorName: string | null;
  patientPhone: string | null;
  patientAddress: string | null;
  paymentMode: PaymentMode;
  /** Rupees taken off; `total` is after the discount. */
  discount: number;
  total: number;
  createdAt: string;
  /** Times the bill was edited; earlier versions come from billsApi.revisions. */
  editCount: number;
  editedAt: string | null;
  items: BillItem[];
  charges: BillCharge[];
};

export type BillInput = {
  customerName?: string;
  patientAge?: number;
  patientGender?: Gender;
  doctorName?: string;
  patientPhone?: string;
  patientAddress?: string;
  paymentMode: PaymentMode;
  /** Optional discount in rupees. */
  discount?: number;
  items: { medicineId: number; quantity: number }[];
  charges?: BillCharge[];
};

export type BillDeleteResult = { id: number; restockedUnits: number; skippedLines: number };

/** One page of a server-side list. */
export type Paged<T> = { items: T[]; total: number; page: number; pageSize: number };

export type StockAction = "added" | "edited" | "deleted" | "sold" | "bill_deleted" | "bill_edited";

export type StockChange = {
  field: "name" | "batch_no" | "expiry_date" | "price" | "quantity";
  old: string | number | null;
  new: string | number | null;
};

export type StockHistoryEntry = {
  id: number;
  medicineId: number;
  medicineName: string;
  batchNo: string;
  action: StockAction;
  changes: StockChange[];
  billId: number | null;
  userName: string;
  userLogin: string;
  createdAt: string;
};

/** One day's bills and stock changes (GET /api/reports/daily). */
export type DailyReport = {
  date: string;
  billCount: number;
  billTotal: number;
  unitsSold: number;
  paymentModes: { mode: string; count: number; total: number }[];
  medicinesSold: { name: string; batchNo: string; units: number; amount: number }[];
  charges: { category: string; total: number }[];
  newBatches: StockHistoryEntry[];
  /** Existing batches whose quantity went up. */
  restocked: StockHistoryEntry[];
  /** Other edits: quantity down, price, expiry, name or batch no. */
  edited: StockHistoryEntry[];
  deleted: StockHistoryEntry[];
  people: {
    userName: string;
    userLogin: string;
    added: number;
    restocked: number;
    edited: number;
    deleted: number;
    bills: number;
    unitsSold: number;
  }[];
  /** Bills edited on this day, with who edited them. */
  billEdits: BillRevision[];
};

export const formatBillNo = (id: number) => `INV-${String(id).padStart(5, "0")}`;
