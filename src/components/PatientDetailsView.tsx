"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { FormError } from "@/components/FormField";
import { FormButtons, PatientFields, readPatient, usePatientDraft, useSave } from "@/components/PhysioForms";
import { patientsApi } from "@/lib/api";
import { genderLabel } from "@/lib/labTests";
import { formatBillNo, formatDate, formatPrice } from "@/lib/medicines";
import { PatientDetails, formatPatientId } from "@/lib/patients";

const card = "rounded-2xl border border-slate-200/80 bg-white shadow-sm";
const cell = "whitespace-nowrap px-5 py-3";

/** Keyed by patient, so one patient's details never show while another's are loading. */
export default function PatientDetailsView() {
  const id = Number(useSearchParams().get("id")) || 0;
  return <Details key={id} id={id} />;
}

function Details({ id }: { id: number }) {
  const router = useRouter();
  const [patient, setPatient] = useState<PatientDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    let stale = false;
    patientsApi.get(id).then(
      (p) => {
        if (stale) return;
        setPatient(p);
        setError(null);
      },
      (e) => {
        if (!stale) setError((e as Error).message);
      },
    );
    return () => {
      stale = true;
    };
  }, [id]);

  const remove = async () => {
    if (!patient || !window.confirm(`Delete ${patient.name} (${formatPatientId(patient.id)})? This can't be undone.`)) return;
    try {
      await patientsApi.remove(patient.id);
      router.push("/patients");
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div>
      <Link href="/patients" className="text-sm font-medium text-brand-700 hover:underline">
        ← Patients
      </Link>
      <div className="mt-3">
        <FormError message={error} />
      </div>
      {!patient && !error && <p className="mt-6 text-sm text-slate-500">Loading…</p>}
      {patient && (
        <>
          <section className={`${card} mt-3 p-5`}>
            {editing ? (
              <Editor
                patient={patient}
                onSaved={(p) => {
                  setPatient(p);
                  setEditing(false);
                }}
                onCancel={() => setEditing(false)}
              />
            ) : (
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-sm text-brand-700">{formatPatientId(patient.id)}</p>
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900">{patient.name}</h1>
                  <p className="mt-1 text-sm text-slate-600">
                    {[patient.age != null ? `${patient.age} years` : "", genderLabel(patient.gender), patient.phone]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Registered {new Date(patient.createdAt).toLocaleDateString("en-IN")} in {patient.source}
                  </p>
                </div>
                <div>
                  <button
                    onClick={() => setEditing(true)}
                    className="rounded-md px-2 py-1 text-sm font-medium text-brand-700 hover:bg-brand-50"
                  >
                    Edit details
                  </button>
                  {patient.bills.length === 0 && patient.slots.length === 0 && (
                    <button onClick={remove} className="rounded-md px-2 py-1 text-sm font-medium text-red-600 hover:bg-red-50">
                      Delete patient
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>

          <Bills patient={patient} />
          <Physiotherapy patient={patient} />
        </>
      )}
    </div>
  );
}

function Editor({
  patient,
  onSaved,
  onCancel,
}: {
  patient: PatientDetails;
  onSaved: (p: PatientDetails) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = usePatientDraft(patient);
  const { busy, error, submit } = useSave(onSaved);
  return (
    <form onSubmit={submit(async () => patientsApi.update(patient.id, readPatient(draft)))} className="grid gap-4">
      <PatientFields draft={draft} onChange={setDraft} />
      <FormButtons busy={busy} error={error} onCancel={onCancel} />
    </form>
  );
}

function Bills({ patient }: { patient: PatientDetails }) {
  const total = patient.bills.reduce((sum, b) => sum + b.total, 0);
  return (
    <section className={`${card} mt-6`}>
      <header className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
        <h2 className="font-semibold text-slate-900">Bills ({patient.bills.length})</h2>
        {patient.bills.length > 0 && <p className="text-sm text-slate-600">Total {formatPrice(total)}</p>}
      </header>
      {patient.bills.length === 0 ? (
        <p className="border-t border-slate-100 px-5 py-4 text-sm text-slate-500">No bills.</p>
      ) : (
        <div className="overflow-x-auto border-t border-slate-100">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className={`${cell} font-semibold`}>Bill No.</th>
                <th className={`${cell} font-semibold`}>Date</th>
                <th className={`${cell} font-semibold`}>Doctor</th>
                <th className={`${cell} font-semibold`}>Payment</th>
                <th className={`${cell} text-right font-semibold`}>Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {patient.bills.map((b) => (
                <tr key={b.id}>
                  <td className={`${cell} font-mono text-xs`}>{formatBillNo(b.id)}</td>
                  <td className={cell}>{new Date(b.createdAt).toLocaleString("en-IN")}</td>
                  <td className={cell}>{b.doctorName ?? "—"}</td>
                  <td className={cell}>{b.paymentMode}</td>
                  <td className={`${cell} text-right font-medium tabular-nums text-slate-900`}>{formatPrice(b.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Physiotherapy({ patient }: { patient: PatientDetails }) {
  return (
    <section className={`${card} mt-6`}>
      <header className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
        <h2 className="font-semibold text-slate-900">Physiotherapy ({patient.slots.length})</h2>
        {patient.slots.length > 0 && (
          <Link href={`/physiotherapy/patient?id=${patient.id}`} className="text-sm font-medium text-brand-700 hover:underline">
            Open sessions and reports
          </Link>
        )}
      </header>
      {patient.slots.length === 0 ? (
        <p className="border-t border-slate-100 px-5 py-4 text-sm text-slate-500">No physiotherapy slots.</p>
      ) : (
        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {patient.slots
            .map((s, i) => (
              <li key={s.id} className="flex flex-wrap items-start justify-between gap-2 px-5 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900">
                    Slot {i + 1}
                    <span className="ml-2 font-normal text-slate-500">From {formatDate(s.startDate)}</span>
                  </p>
                  <p className="mt-0.5 break-words text-slate-600">{s.chiefComplaint}</p>
                </div>
                <p className="text-slate-700">
                  {s.sessions.filter((x) => x.status === "done").length}/{s.sessions.length} done · {formatPrice(s.charges)}
                </p>
              </li>
            ))
            .reverse()}
        </ul>
      )}
    </section>
  );
}
