"use client";

import { useId, useState } from "react";
import { Field, FormError, inputClass } from "@/components/FormField";
import PatientMatches from "@/components/PatientMatches";
import { Gender } from "@/lib/medicines";
import { PatientInput, PatientMatch, PhysioSlot, PhysioSlotInput, normalizePhone } from "@/lib/patients";

export const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD

export const saveButton =
  "inline-flex items-center justify-center rounded-lg bg-linear-to-b from-brand-500 to-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-brand-600/25 hover:from-brand-600 hover:to-brand-700 disabled:opacity-60";
export const cancelButton =
  "rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60";

/** Runs a save, keeping its busy and error state. */
export function useSave<T>(onSaved: (saved: T) => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = (save: () => Promise<T>) => async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onSaved(await save());
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, submit };
}

export function FormButtons({ busy, error, onCancel }: { busy: boolean; error: string | null; onCancel: () => void }) {
  return (
    <>
      <FormError message={error} />
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onCancel} disabled={busy} className={cancelButton}>
          Cancel
        </button>
        <button disabled={busy} className={saveButton}>
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
    </>
  );
}

export function TextArea({ label, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <textarea id={id} rows={3} maxLength={5000} className={inputClass} {...props} />
    </div>
  );
}

export type PatientDraft = { name: string; phone: string; age: string; gender: Gender | "" };

export function usePatientDraft(p?: PatientMatch) {
  return useState<PatientDraft>({
    name: p?.name ?? "",
    phone: p?.phone ?? "",
    age: p?.age != null ? String(p.age) : "",
    gender: p?.gender ?? "",
  });
}

/** Throws a message to show when something is missing. */
export function readPatient(d: PatientDraft): PatientInput {
  const phone = normalizePhone(d.phone);
  if (!phone) throw new Error("Enter a valid 10-digit mobile number");
  if (!d.name.trim()) throw new Error("Enter the patient's name");
  if (!d.age) throw new Error("Enter the patient's age");
  if (!d.gender) throw new Error("Choose the patient's gender");
  return { name: d.name.trim(), phone, age: Number(d.age), gender: d.gender };
}

export function PatientFields({
  draft,
  onChange,
  suggest,
}: {
  draft: PatientDraft;
  onChange: (d: PatientDraft) => void;
  /** Offer patients already registered with the phone number. */
  suggest?: boolean;
}) {
  const genderId = useId();
  const set = (patch: Partial<PatientDraft>) => onChange({ ...draft, ...patch });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <Field
          label="Phone number"
          inputMode="tel"
          maxLength={20}
          required
          value={draft.phone}
          onChange={(e) => set({ phone: e.target.value })}
        />
        {suggest && (
          <PatientMatches
            phone={draft.phone}
            name={draft.name}
            onPick={(p) =>
              set({ name: p.name, age: p.age != null ? String(p.age) : draft.age, gender: p.gender ?? draft.gender })
            }
          />
        )}
      </div>
      <Field label="Patient name" maxLength={200} required value={draft.name} onChange={(e) => set({ name: e.target.value })} />
      <Field
        label="Age"
        type="number"
        min={0}
        max={150}
        required
        value={draft.age}
        onChange={(e) => set({ age: e.target.value })}
      />
      <div>
        <label htmlFor={genderId} className="mb-1.5 block text-sm font-medium text-slate-700">
          Gender
        </label>
        <select
          id={genderId}
          required
          value={draft.gender}
          onChange={(e) => set({ gender: e.target.value as Gender | "" })}
          className={inputClass}
        >
          <option value="">Choose</option>
          <option value="M">Male</option>
          <option value="F">Female</option>
          <option value="O">Other</option>
        </select>
      </div>
    </div>
  );
}

export type SlotDraft = Record<
  "startDate" | "chiefComplaint" | "diagnosis" | "examination" | "treatment" | "charges" | "sessionCount",
  string
>;

export function useSlotDraft(s?: PhysioSlot) {
  return useState<SlotDraft>(() => ({
    startDate: s?.startDate ?? today(),
    chiefComplaint: s?.chiefComplaint ?? "",
    diagnosis: s?.diagnosis ?? "",
    examination: s?.examination ?? "",
    treatment: s?.treatment ?? "",
    charges: s ? String(s.charges) : "",
    sessionCount: s ? String(s.sessions.length) : "7",
  }));
}

export const readSlot = (d: SlotDraft): PhysioSlotInput => ({
  startDate: d.startDate,
  chiefComplaint: d.chiefComplaint.trim(),
  diagnosis: d.diagnosis.trim() || null,
  examination: d.examination.trim() || null,
  treatment: d.treatment.trim() || null,
  charges: Number(d.charges),
  sessionCount: Number(d.sessionCount),
});

export function SlotFields({ draft, onChange }: { draft: SlotDraft; onChange: (d: SlotDraft) => void }) {
  const bind = (key: keyof SlotDraft) => ({
    value: draft[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({ ...draft, [key]: e.target.value }),
  });
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Date" type="date" min="2000-01-01" max="2100-01-01" required {...bind("startDate")} />
        <Field label="Number of sessions" type="number" min={1} max={100} step={1} required {...bind("sessionCount")} />
        <Field
          label="Charges (₹)"
          hint="Total for all the sessions"
          type="number"
          min={0}
          max={99999999}
          step="0.01"
          required
          {...bind("charges")}
        />
      </div>
      <TextArea label="Chief complaint" required {...bind("chiefComplaint")} maxLength={2000} />
      <TextArea label="Diagnosis" {...bind("diagnosis")} maxLength={2000} />
      <TextArea label="Examination" {...bind("examination")} />
      <TextArea label="Treatment" {...bind("treatment")} />
    </div>
  );
}
