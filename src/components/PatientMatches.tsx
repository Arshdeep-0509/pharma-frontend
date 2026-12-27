"use client";

import { useEffect, useState } from "react";
import { patientsApi } from "@/lib/api";
import { PatientMatch, formatPatientId, normalizePhone, sameName } from "@/lib/patients";
import { useDebouncedValue } from "@/lib/useDebouncedValue";

/**
 * Shown under a phone number field: who is already registered with that number, to pick from.
 * Phone and name together identify a patient, so any other name gets a new patient ID.
 */
export default function PatientMatches({
  phone,
  name,
  onPick,
}: {
  phone: string;
  name: string;
  onPick: (patient: PatientMatch) => void;
}) {
  const number = normalizePhone(useDebouncedValue(phone));
  const [found, setFound] = useState<{ phone: string; patients: PatientMatch[] } | null>(null);

  useEffect(() => {
    if (!number) return;
    let stale = false;
    patientsApi.lookup(number).then(
      (patients) => {
        if (!stale) setFound({ phone: number, patients });
      },
      () => {}, // only a convenience: the server matches the patient when saving
    );
    return () => {
      stale = true;
    };
  }, [number]);

  if (!number || found?.phone !== number || found.patients.length === 0) return null;
  const current = found.patients.find((p) => sameName(p.name, name));

  return (
    <div className="mt-2 rounded-lg bg-brand-50 p-2.5 text-xs text-slate-600">
      <p>Already registered with this number:</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {found.patients.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onPick(p)}
            aria-pressed={p === current}
            className={`rounded-lg border px-2.5 py-1.5 text-left font-medium ${
              p === current
                ? "border-brand-600 bg-brand-600 text-white"
                : "border-brand-200 bg-white text-brand-700 hover:bg-brand-100"
            }`}
          >
            {p.name} · {formatPatientId(p.id)}
          </button>
        ))}
      </div>
      {!current && name.trim() && <p className="mt-1.5">Saving as “{name.trim()}” registers a new patient.</p>}
    </div>
  );
}
