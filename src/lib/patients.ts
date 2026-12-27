import { Gender } from "@/lib/medicines";

/** A registered patient. The same ID is used by billing and physiotherapy. */
export type PatientMatch = { id: number; name: string; phone: string; age: number | null; gender: Gender | null };
export type PatientInput = { name: string; phone: string; age: number; gender: Gender };

export type SessionStatus = "pending" | "done" | "missed";
export type PhysioSessionInput = { sessionDate: string; status: SessionStatus; report: string | null };
export type PhysioSession = PhysioSessionInput & {
  id: number;
  number: number;
  updatedByName: string | null;
  updatedAt: string | null;
};

type SlotFields = {
  startDate: string;
  chiefComplaint: string;
  diagnosis: string | null;
  examination: string | null;
  treatment: string | null;
  /** Rupees for the whole slot, not per session. */
  charges: number;
};
export type PhysioSlotInput = SlotFields & { sessionCount: number };
export type PhysioSlot = SlotFields & {
  id: number;
  createdByName: string;
  createdAt: string;
  sessions: PhysioSession[];
};

export type PhysioPatient = PatientMatch & { createdAt: string; slots: PhysioSlot[] };
/** A line in the patient list; the session counts are for the latest slot. */
export type PhysioPatientRow = PatientMatch & {
  createdAt: string;
  slotCount: number;
  sessionsDone: number;
  sessionsPending: number;
  sessionsTotal: number;
};

/** Where a patient was first registered. */
type Registered = { source: "billing" | "physiotherapy"; createdAt: string };
/** A line in the hospital-wide patient list (admins and developers). */
export type PatientRow = PatientMatch & Registered & { billCount: number; slotCount: number };
export type PatientBill = {
  id: number;
  createdAt: string;
  doctorName: string | null;
  paymentMode: string;
  total: number;
};
/** Everything recorded for one patient; bills are newest first. */
export type PatientDetails = PatientMatch & Registered & { bills: PatientBill[]; slots: PhysioSlot[] };

export const formatPatientId = (id: number) => `DPL-${String(id).padStart(5, "0")}`;

/** The 10-digit number, or null if it isn't a valid Indian mobile. Mirrors app/identity.py. */
export function normalizePhone(value: string): string | null {
  let digits = value.replace(/[\s\-()]/g, "");
  if (digits.startsWith("+91")) digits = digits.slice(3);
  else if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

/** How the server decides two names are the same patient. */
export const sameName = (a: string, b: string) => {
  const key = (s: string) => s.toLowerCase().split(/\s+/).filter(Boolean).join(" ");
  return key(a) === key(b);
};
