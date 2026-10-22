"use client";

import { useState } from "react";
import { Medicine, MedicineInput } from "@/lib/medicines";

type Props = {
  initial?: Medicine;
  onSave: (input: MedicineInput) => Promise<void>;
  onClose: () => void;
};

type FormState = { name: string; batchNo: string; expiryDate: string; price: string; quantity: string };
type Errors = Partial<Record<keyof FormState, string>>;

function validate(f: FormState): Errors {
  const errors: Errors = {};
  if (!f.name.trim()) errors.name = "Medicine name is required";
  if (!f.batchNo.trim()) errors.batchNo = "Batch number is required";
  if (!f.expiryDate) errors.expiryDate = "Expiry date is required";
  if (f.price === "" || Number(f.price) < 0) errors.price = "Enter a valid price";
  if (f.quantity === "" || !Number.isInteger(Number(f.quantity)) || Number(f.quantity) < 0)
    errors.quantity = "Enter a whole number, 0 or more";
  return errors;
}

export default function MedicineFormModal({ initial, onSave, onClose }: Props) {
  const [form, setForm] = useState<FormState>({
    name: initial?.name ?? "",
    batchNo: initial?.batchNo ?? "",
    expiryDate: initial?.expiryDate ?? "",
    price: initial ? String(initial.price) : "",
    quantity: initial ? String(initial.quantity) : "",
  });
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const set = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    setServerError(null);
    try {
      await onSave({
        name: form.name.trim(),
        batchNo: form.batchNo.trim().toUpperCase(),
        expiryDate: form.expiryDate,
        price: Number(form.price),
        quantity: Number(form.quantity),
      });
    } catch (err) {
      setServerError((err as Error).message);
      setSaving(false);
    }
  };

  const field = (
    key: keyof FormState,
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <div>
      <label htmlFor={key} className="mb-1 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <input
        id={key}
        value={form[key]}
        onChange={set(key)}
        className={`w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-500 ${
          errors[key] ? "border-red-400" : "border-slate-300"
        }`}
        {...props}
      />
      {errors[key] && <p className="mt-1 text-xs text-red-600">{errors[key]}</p>}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-lg rounded-xl bg-white p-6 shadow-xl"
      >
        <h2 className="text-lg font-semibold text-slate-900">
          {initial ? "Edit medicine" : "Add medicine"}
        </h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            {field("name", "Medicine name", { placeholder: "e.g. Paracetamol 500mg", autoFocus: true })}
          </div>
          {field("batchNo", "Batch no.", { placeholder: "e.g. PCM-2401" })}
          {field("expiryDate", "Expiry date", { type: "date" })}
          {field("price", "Price (₹ per unit)", { type: "number", step: "0.01", min: "0" })}
          {field("quantity", "Quantity", { type: "number", step: "1", min: "0" })}
        </div>
        {serverError && (
          <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{serverError}</p>
        )}
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-linear-to-b from-brand-500 to-brand-600 shadow-md shadow-brand-600/25 px-4 py-2 text-sm font-medium text-white hover:from-brand-600 hover:to-brand-700 disabled:opacity-60"
          >
            {saving ? "Saving…" : initial ? "Save changes" : "Add medicine"}
          </button>
        </div>
      </form>
    </div>
  );
}
