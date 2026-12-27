"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FormError } from "@/components/FormField";
import {
  PatientFields,
  SlotFields,
  cancelButton,
  readPatient,
  readSlot,
  saveButton,
  usePatientDraft,
  useSlotDraft,
} from "@/components/PhysioForms";
import { physioApi } from "@/lib/api";

const card = "rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm";

/**
 * Next.js keeps a page's state after leaving it. Starting over on leaving means the next patient
 * never opens with the previous one's details.
 */
export default function NewPhysioPatientPage() {
  const [visit, setVisit] = useState(0);
  useEffect(() => () => setVisit((v) => v + 1), []);
  return <NewPatientForm key={visit} />;
}

function NewPatientForm() {
  const router = useRouter();
  const [patient, setPatient] = usePatientDraft();
  const [slot, setSlot] = useSlotDraft();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const saved = await physioApi.create({ ...readPatient(patient), slot: readSlot(slot) });
      router.push(`/physiotherapy/patient?id=${saved.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div>
      <Link href="/physiotherapy" className="text-sm font-medium text-brand-700 hover:underline">
        ← Physiotherapy
      </Link>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">New patient</h1>
      <p className="mt-1 text-sm text-slate-500">Start with the phone number: a registered patient keeps the same patient ID</p>

      <form onSubmit={save} className="mt-6 grid max-w-3xl gap-6">
        <section className={card}>
          <h2 className="mb-4 font-semibold text-slate-900">Patient details</h2>
          <PatientFields draft={patient} onChange={setPatient} suggest />
        </section>
        <section className={card}>
          <h2 className="mb-4 font-semibold text-slate-900">Slot</h2>
          <SlotFields draft={slot} onChange={setSlot} />
        </section>
        <FormError message={error} />
        <div className="flex justify-end gap-3">
          <button type="button" onClick={() => router.push("/physiotherapy")} disabled={busy} className={cancelButton}>
            Cancel
          </button>
          <button disabled={busy} className={saveButton}>
            {busy ? "Saving…" : "Save patient"}
          </button>
        </div>
      </form>
    </div>
  );
}
