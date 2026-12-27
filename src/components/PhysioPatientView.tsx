"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useCurrentUser } from "@/components/AuthProvider";
import { Field, FormError, inputClass } from "@/components/FormField";
import {
  PatientFields,
  SlotFields,
  TextArea,
  cancelButton,
  readPatient,
  readSlot,
  saveButton,
  usePatientDraft,
  useSlotDraft,
} from "@/components/PhysioForms";
import { physioApi } from "@/lib/api";
import { canManagePhysio } from "@/lib/auth";
import { genderLabel } from "@/lib/labTests";
import { formatDate, formatPrice } from "@/lib/medicines";
import { PhysioPatient, PhysioSession, PhysioSlot, SessionStatus, formatPatientId } from "@/lib/patients";

const card = "rounded-2xl border border-slate-200/80 bg-white shadow-sm";
const linkButton = "rounded-md px-2 py-1 text-sm font-medium text-brand-700 hover:bg-brand-50";
const deleteButton = "rounded-md px-2 py-1 text-sm font-medium text-red-600 hover:bg-red-50";

const statusMeta: Record<SessionStatus, { label: string; className: string }> = {
  pending: { label: "Pending", className: "bg-slate-100 text-slate-700" },
  done: { label: "Done", className: "bg-emerald-50 text-emerald-700" },
  missed: { label: "Missed", className: "bg-amber-50 text-amber-700" },
};

/** Keyed by patient, so one patient's details never show while another's are loading. */
export default function PhysioPatientView() {
  const id = Number(useSearchParams().get("id")) || 0;
  return <PatientView key={id} id={id} />;
}

function PatientView({ id }: { id: number }) {
  const router = useRouter();
  const canManage = canManagePhysio(useCurrentUser());
  const [patient, setPatient] = useState<PhysioPatient | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<"patient" | "slot" | null>(null);

  useEffect(() => {
    let stale = false;
    physioApi.get(id).then(
      (p) => {
        if (!stale) setPatient(p);
      },
      (e) => {
        if (!stale) setError((e as Error).message);
      },
    );
    return () => {
      stale = true;
    };
  }, [id]);

  const saved = (p: PhysioPatient) => {
    setPatient(p);
    setForm(null);
    setError(null);
  };

  const removePatient = async () => {
    if (!patient || !window.confirm(`Delete ${patient.name} (${formatPatientId(patient.id)})? This can't be undone.`)) return;
    try {
      await physioApi.remove(patient.id);
      router.push("/physiotherapy");
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const removeSlot = async (slot: PhysioSlot, number: number) => {
    if (!patient) return;
    if (!window.confirm(`Delete slot ${number} with its ${slot.sessions.length} sessions and reports? This can't be undone.`))
      return;
    try {
      await physioApi.removeSlot(slot.id);
      const slots = patient.slots.filter((s) => s.id !== slot.id);
      // Without slots, a patient first registered by billing is no longer a physiotherapy patient.
      if (slots.length === 0) return router.push("/physiotherapy");
      setPatient({ ...patient, slots });
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div>
      <Link href="/physiotherapy" className="text-sm font-medium text-brand-700 hover:underline">
        ← Physiotherapy
      </Link>
      <div className="mt-3">
        <FormError message={error} />
      </div>
      {!patient && !error && <p className="mt-6 text-sm text-slate-500">Loading…</p>}
      {patient && (
        <>
          <section className={`${card} mt-3 p-5`}>
            {form === "patient" ? (
              <PatientEditor patient={patient} onSaved={saved} onCancel={() => setForm(null)} />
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
                    Registered {new Date(patient.createdAt).toLocaleDateString("en-IN")}
                  </p>
                </div>
                <div>
                  {canManage && (
                    <button onClick={() => setForm("patient")} className={linkButton}>
                      Edit details
                    </button>
                  )}
                  {canManage && patient.slots.length === 0 && (
                    <button onClick={removePatient} className={deleteButton}>
                      Delete patient
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>

          <div className="mt-6 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">Slots</h2>
            {form !== "slot" && (
              <button onClick={() => setForm("slot")} className={saveButton}>
                Add new slot
              </button>
            )}
          </div>
          {form === "slot" && (
            <section className={`${card} mt-4 p-5`}>
              <h3 className="mb-4 font-semibold text-slate-900">Slot {patient.slots.length + 1}</h3>
              <SlotEditor patientId={patient.id} onSaved={saved} onCancel={() => setForm(null)} />
            </section>
          )}
          <div className="mt-4 grid gap-4">
            {patient.slots
              .map((slot, i) => (
                <SlotCard
                  key={slot.id}
                  slot={slot}
                  number={i + 1}
                  latest={i === patient.slots.length - 1}
                  patientId={patient.id}
                  onSaved={setPatient}
                  canEdit={canManage}
                  onDelete={canManage ? () => removeSlot(slot, i + 1) : undefined}
                />
              ))
              .reverse()}
            {patient.slots.length === 0 && <p className="text-sm text-slate-500">No slots yet.</p>}
          </div>
        </>
      )}
    </div>
  );
}

/** Runs a save, keeping its busy and error state. */
function useSave(onSaved: (p: PhysioPatient) => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = (save: () => Promise<PhysioPatient>) => async (e: React.FormEvent) => {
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

function FormButtons({ busy, error, onCancel }: { busy: boolean; error: string | null; onCancel: () => void }) {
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

type EditorProps = { onSaved: (p: PhysioPatient) => void; onCancel: () => void };

function PatientEditor({ patient, onSaved, onCancel }: EditorProps & { patient: PhysioPatient }) {
  const [draft, setDraft] = usePatientDraft(patient);
  const { busy, error, submit } = useSave(onSaved);
  return (
    <form onSubmit={submit(async () => physioApi.update(patient.id, readPatient(draft)))} className="grid gap-4">
      <PatientFields draft={draft} onChange={setDraft} />
      <FormButtons busy={busy} error={error} onCancel={onCancel} />
    </form>
  );
}

function SlotEditor({ patientId, slot, onSaved, onCancel }: EditorProps & { patientId: number; slot?: PhysioSlot }) {
  const [draft, setDraft] = useSlotDraft(slot);
  const { busy, error, submit } = useSave(onSaved);
  const save = () =>
    slot ? physioApi.updateSlot(slot.id, readSlot(draft)) : physioApi.addSlot(patientId, readSlot(draft));
  return (
    <form onSubmit={submit(save)} className="grid gap-4">
      <SlotFields draft={draft} onChange={setDraft} />
      <FormButtons busy={busy} error={error} onCancel={onCancel} />
    </form>
  );
}

function SlotCard({
  slot,
  number,
  latest,
  patientId,
  onSaved,
  canEdit,
  onDelete,
}: {
  slot: PhysioSlot;
  number: number;
  latest: boolean;
  patientId: number;
  onSaved: (p: PhysioPatient) => void;
  canEdit: boolean;
  onDelete?: () => void;
}) {
  const [open, setOpen] = useState(latest);
  const [editing, setEditing] = useState(false);
  const done = slot.sessions.filter((s) => s.status === "done").length;
  const completed = slot.sessions.every((s) => s.status !== "pending");
  const notes = [
    ["Chief complaint", slot.chiefComplaint],
    ["Diagnosis", slot.diagnosis],
    ["Examination", slot.examination],
    ["Treatment", slot.treatment],
  ];

  return (
    <section className={card}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-4 text-left"
      >
        <span>
          <span className="font-semibold text-slate-900">Slot {number}</span>
          <span className="ml-3 text-sm text-slate-500">
            From {formatDate(slot.startDate)} · {slot.sessions.length} session{slot.sessions.length === 1 ? "" : "s"} ·{" "}
            {formatPrice(slot.charges)}
          </span>
        </span>
        <span className={`text-sm font-medium ${completed ? "text-emerald-700" : "text-slate-600"}`}>
          {done}/{slot.sessions.length} done{completed && " · Completed"}
        </span>
      </button>
      {open && (
        <div className="border-t border-slate-100 p-5">
          {editing ? (
            <SlotEditor
              patientId={patientId}
              slot={slot}
              onSaved={(p) => {
                onSaved(p);
                setEditing(false);
              }}
              onCancel={() => setEditing(false)}
            />
          ) : (
            <>
              <dl className="grid gap-4 sm:grid-cols-2">
                {notes.map(([label, text]) => (
                  <div key={label}>
                    <dt className="text-xs font-semibold text-slate-500">{label}</dt>
                    <dd className="mt-0.5 whitespace-pre-wrap break-words text-sm text-slate-800">{text || "—"}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-500">Added by {slot.createdByName}</p>
                <div>
                  {canEdit && (
                    <button onClick={() => setEditing(true)} className={linkButton}>
                      Edit slot
                    </button>
                  )}
                  {onDelete && (
                    <button onClick={onDelete} className={deleteButton}>
                      Delete slot
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
          <h3 className="mt-5 text-sm font-semibold text-slate-900">Sessions</h3>
          <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
            {slot.sessions.map((s) => (
              <SessionRow key={s.id} session={s} onSaved={onSaved} />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function SessionRow({ session, onSaved }: { session: PhysioSession; onSaved: (p: PhysioPatient) => void }) {
  const [editing, setEditing] = useState(false);
  const meta = statusMeta[session.status];

  if (editing)
    return (
      <li className="bg-slate-50 p-4">
        <SessionEditor
          session={session}
          onSaved={(p) => {
            onSaved(p);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      </li>
    );

  return (
    <li className="px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-700">
          <span className="font-medium text-slate-900">Session {session.number}</span> · {formatDate(session.sessionDate)}
          <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-medium ${meta.className}`}>{meta.label}</span>
        </p>
        <button
          onClick={() => setEditing(true)}
          aria-label={`${session.report ? "Edit" : "Add report for"} session ${session.number}`}
          className={linkButton}
        >
          {session.report ? "Edit" : "Add report"}
        </button>
      </div>
      {session.report && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-700">{session.report}</p>}
      {session.updatedByName && <p className="mt-1 text-xs text-slate-500">Updated by {session.updatedByName}</p>}
    </li>
  );
}

function SessionEditor({ session, onSaved, onCancel }: EditorProps & { session: PhysioSession }) {
  const [date, setDate] = useState(session.sessionDate);
  // Opened to write up a visit, so a pending session is suggested as done.
  const [status, setStatus] = useState<SessionStatus>(session.status === "pending" ? "done" : session.status);
  const [report, setReport] = useState(session.report ?? "");
  const { busy, error, submit } = useSave(onSaved);
  return (
    <form
      onSubmit={submit(() => physioApi.updateSession(session.id, { sessionDate: date, status, report: report.trim() || null }))}
      className="grid gap-4"
    >
      <p className="text-sm font-semibold text-slate-900">Session {session.number}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Date"
          type="date"
          min="2000-01-01"
          max="2100-01-01"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-slate-700">Status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as SessionStatus)} className={inputClass}>
            <option value="done">Done</option>
            <option value="pending">Pending</option>
            <option value="missed">Missed</option>
          </select>
        </label>
      </div>
      <TextArea label="Report" rows={4} value={report} onChange={(e) => setReport(e.target.value)} />
      <FormButtons busy={busy} error={error} onCancel={onCancel} />
    </form>
  );
}
