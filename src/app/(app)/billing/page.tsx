"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { useCurrentUser } from "@/components/AuthProvider";
import BillChargesPanel from "@/components/BillChargesPanel";
import { useInventory } from "@/components/InventoryProvider";
import { useNotifications } from "@/components/NotificationsProvider";
import Pagination from "@/components/Pagination";
import PatientMatches from "@/components/PatientMatches";
import { Icon } from "@/components/Sidebar";
import { billsApi, editRequestsApi } from "@/lib/api";
import { canDeleteBills, canManageUsers } from "@/lib/auth";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import { downloadBillCsv, downloadBillPdf } from "@/lib/billExport";
import { business } from "@/lib/business";
import { formatPatientId, normalizePhone } from "@/lib/patients";
import { BillRevision, EditRequest, timeAgo } from "@/lib/notifications";
import {
  Bill,
  BillCharge,
  BillItem,
  Gender,
  Paged,
  PAYMENT_MODES,
  PaymentMode,
  daysUntil,
  formatBillNo,
  formatDate,
  formatPrice,
} from "@/lib/medicines";

type CartLine = { medicineId: number; quantity: number };
/** A bill loaded into the form for editing. */
type Editing = {
  bill: Bill;
  /** Units of each medicine already on the bill; they count as available stock while editing. */
  original: Map<number, number>;
  /** Sale-time prices of lines already on the bill (the server keeps them). */
  prices: Map<number, number>;
  /** Lines whose medicine batch was deleted; they stay on the bill unchanged. */
  kept: BillItem[];
};
/** A charge in the current bill; `key` only identifies the row on screen. */
type ChargeLine = BillCharge & { key: number };

type PatientForm = {
  name: string;
  age: string;
  gender: Gender | "";
  doctor: string;
  phone: string;
  address: string;
  paymentMode: PaymentMode;
};
const emptyPatient: PatientForm = { name: "", age: "", gender: "", doctor: "", phone: "", address: "", paymentMode: "Cash" };
let chargeKey = 0;

const field =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-500";

export default function BillingPage() {
  const { medicines, createBill, updateBill, deleteBill } = useInventory();
  const me = useCurrentUser();
  const canDelete = canDeleteBills(me);
  // Admins and developers edit bills directly; everyone else asks them first.
  const editsDirectly = canManageUsers(me);
  const { requestsVersion } = useNotifications();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [myRequests, setMyRequests] = useState<Map<number, EditRequest>>(new Map());
  const [myRequestsVersion, setMyRequestsVersion] = useState(0);
  const [requesting, setRequesting] = useState<Bill | null>(null);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [charges, setCharges] = useState<ChargeLine[]>([]);
  const addCharge = (c: BillCharge) => setCharges((cs) => [...cs, { ...c, key: ++chargeKey }]);
  const updateCharge = (key: number, patch: Partial<BillCharge>) =>
    setCharges((cs) => cs.map((c) => (c.key === key ? { ...c, ...patch } : c)));
  const removeCharge = (key: number) => setCharges((cs) => cs.filter((c) => c.key !== key));
  const chargesTotal = charges.reduce((s, c) => s + c.price * c.quantity, 0);
  const [discountInput, setDiscountInput] = useState(""); // optional, rupees
  const [patient, setPatient] = useState<PatientForm>(emptyPatient);
  const setP = (patch: Partial<PatientForm>) => setPatient((p) => ({ ...p, ...patch }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Bill | null>(null);
  const [bills, setBills] = useState<Paged<Bill> | null>(null);
  const [billsError, setBillsError] = useState<string | null>(null);
  const [billQuery, setBillQuery] = useState("");
  const billSearch = useDebouncedValue(billQuery).trim();
  const [billPage, setBillPage] = useState(1);
  const [billsVersion, setBillsVersion] = useState(0); // bumped to reload the list
  const [deleting, setDeleting] = useState<Bill | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let stale = false; // ignore a slow response once the search or page has moved on
    billsApi.list({ q: billSearch, page: billPage }).then(
      (result) => {
        if (stale) return;
        setBills(result);
        setBillsError(null);
      },
      (e) => {
        if (!stale) setBillsError((e as Error).message);
      },
    );
    return () => {
      stale = true;
    };
  }, [billSearch, billPage, billsVersion]);

  // My latest edit request per bill; reloads live when an admin decides (via the socket).
  useEffect(() => {
    if (editsDirectly) return;
    let stale = false;
    editRequestsApi.list().then(
      (requests) => {
        if (stale) return;
        const latest = new Map<number, EditRequest>();
        for (const r of requests) if (!latest.has(r.billId)) latest.set(r.billId, r); // newest first
        setMyRequests(latest);
      },
      () => {},
    );
    return () => {
      stale = true;
    };
  }, [editsDirectly, requestsVersion, myRequestsVersion]);

  const byId = useMemo(() => new Map(medicines.map((m) => [m.id, m])), [medicines]);
  /** Units that can go on the bill: stock, plus what this bill already has while editing it. */
  const available = (id: number) => (byId.get(id)?.quantity ?? 0) + (editing?.original.get(id) ?? 0);

  // Only unexpired batches with stock can be sold; earliest expiry first within a medicine (FEFO).
  const sellable = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return medicines
      .filter((m) => (m.quantity > 0 || (editing?.original.get(m.id) ?? 0) > 0) && daysUntil(m.expiryDate) >= 0)
      .filter((m) => !q || m.name.toLowerCase().includes(q) || m.batchNo.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name) || a.expiryDate.localeCompare(b.expiryDate));
  }, [medicines, debouncedQuery, editing]);

  const { lines, total, units } = useMemo(() => {
    const lines = cart.flatMap((l) => {
      const m = byId.get(l.medicineId);
      // While editing, lines already on the bill keep their sale-time price.
      const price = editing?.prices.get(l.medicineId) ?? m?.price ?? 0;
      return m ? [{ ...l, medicine: m, price, amount: price * l.quantity }] : [];
    });
    const kept = editing?.kept ?? [];
    return {
      lines,
      total: lines.reduce((sum, l) => sum + l.amount, 0) + kept.reduce((s, i) => s + i.price * i.quantity, 0),
      units: lines.reduce((n, l) => n + l.quantity, 0) + kept.reduce((n, i) => n + i.quantity, 0),
    };
  }, [cart, byId, editing]);
  // O(1) lookup per list row instead of scanning the cart for every medicine.
  const cartQty = useMemo(() => new Map(cart.map((l) => [l.medicineId, l.quantity])), [cart]);
  const inCart = (id: number) => cartQty.get(id) ?? 0;

  const setQty = (id: number, qty: number) => {
    const max = available(id);
    const q = Math.max(0, Math.min(max, Math.floor(qty) || 0));
    setCart((c) =>
      q === 0
        ? c.filter((l) => l.medicineId !== id)
        : c.some((l) => l.medicineId === id)
          ? c.map((l) => (l.medicineId === id ? { ...l, quantity: q } : l))
          : [...c, { medicineId: id, quantity: q }],
    );
  };

  const subtotal = total + chargesTotal;
  const discount = Number(discountInput) || 0;
  const discountError =
    discount < 0
      ? "Discount can't be negative"
      : discount > subtotal
        ? "Discount can't be more than the bill amount"
        : null;

  const resetForm = () => {
    setCart([]);
    setCharges([]);
    setDiscountInput("");
    setPatient(emptyPatient);
    setEditing(null);
    setError(null);
  };

  /** Loads a bill into the form. Saving then updates that bill instead of creating one. */
  const startEdit = (bill: Bill) => {
    if (
      !editing &&
      (cart.length > 0 || charges.length > 0) &&
      !window.confirm("Your current bill hasn't been completed. Discard it and edit the selected bill instead?")
    )
      return;
    const original = new Map<number, number>();
    const prices = new Map<number, number>();
    for (const i of bill.items) {
      if (i.medicineId === null) continue;
      original.set(i.medicineId, (original.get(i.medicineId) ?? 0) + i.quantity);
      prices.set(i.medicineId, i.price);
    }
    setEditing({ bill, original, prices, kept: bill.items.filter((i) => i.medicineId === null) });
    setCart([...original].map(([medicineId, quantity]) => ({ medicineId, quantity })));
    setCharges((bill.charges ?? []).map((c) => ({ ...c, key: ++chargeKey })));
    setPatient({
      name: bill.customerName ?? "",
      age: bill.patientAge != null ? String(bill.patientAge) : "",
      gender: (bill.patientGender ?? "") as Gender | "",
      doctor: bill.doctorName ?? "",
      phone: bill.patientPhone ?? "",
      address: bill.patientAddress ?? "",
      paymentMode: bill.paymentMode,
    });
    setDiscountInput(bill.discount > 0 ? String(bill.discount) : "");
    setError(null);
    setReceipt(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Bills from before phone numbers were required can still be edited without one.
  const phoneOptional = !!editing && !editing.bill.patientPhone;

  const checkout = async () => {
    const phone = patient.phone.trim();
    if (phone || !phoneOptional) {
      if (!patient.name.trim()) return setError("Enter the patient's name");
      if (!phone) return setError("Enter the patient's phone number");
      if (phone !== editing?.bill.patientPhone && !normalizePhone(phone))
        return setError("Enter a valid 10-digit mobile number");
    }
    setBusy(true);
    setError(null);
    try {
      const input = {
        customerName: patient.name.trim() || undefined,
        patientAge: patient.age ? Number(patient.age) : undefined,
        patientGender: patient.gender || undefined,
        doctorName: patient.doctor.trim() || undefined,
        patientPhone: patient.phone.trim() || undefined,
        patientAddress: patient.address.trim() || undefined,
        paymentMode: patient.paymentMode,
        discount: discount > 0 ? Math.round(discount * 100) / 100 : undefined,
        items: lines.map((l) => ({ medicineId: l.medicineId, quantity: l.quantity })),
        charges: charges.map((c) => ({ category: c.category, description: c.description, price: c.price, quantity: c.quantity })),
      };
      if (editing) {
        const bill = await updateBill(editing.bill.id, input);
        setBillsVersion((v) => v + 1);
        setMyRequestsVersion((v) => v + 1);
        setNotice(`Changes to bill ${formatBillNo(bill.id)} saved.`);
        resetForm();
        setReceipt(bill);
        return;
      }
      const bill = await createBill(input);
      // Back to the first page without a search, where the new bill is on top.
      setBillQuery("");
      setBillPage(1);
      setBillsVersion((v) => v + 1);
      setReceipt(bill);
      resetForm();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Billing</h1>
      <p className="mt-1 text-sm text-slate-500">
        Sold quantities are deducted from stock automatically when a bill is completed
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        {/* Medicine picker */}
        <section className="rounded-2xl border border-slate-200/80 bg-white shadow-sm lg:col-span-3">
          <div className="border-b border-slate-100 p-4">
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">
                <Icon d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" className="h-4 w-4" />
              </span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search medicine or batch no."
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>
          <ul className="max-h-[32rem] divide-y divide-slate-100 overflow-y-auto">
            {sellable.map((m) => {
              const left = available(m.id) - inCart(m.id);
              return (
                <li key={m.id} className="flex items-center justify-between gap-4 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">{m.name}</p>
                    <p className="truncate text-xs text-slate-500">
                      <span className="font-mono">{m.batchNo}</span> · Exp {formatDate(m.expiryDate)} ·{" "}
                      <span className={left < 50 ? "text-amber-600" : ""}>{left} available</span>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-sm tabular-nums text-slate-700">{formatPrice(m.price)}</span>
                    <button
                      onClick={() => setQty(m.id, inCart(m.id) + 1)}
                      disabled={left <= 0}
                      className="inline-flex items-center gap-1 rounded-lg bg-linear-to-b from-brand-500 to-brand-600 shadow-md shadow-brand-600/25 px-3 py-1.5 text-sm font-medium text-white hover:from-brand-600 hover:to-brand-700 disabled:from-slate-300 disabled:to-slate-300 disabled:shadow-none"
                    >
                      <Icon d="M12 5v14M5 12h14" className="h-4 w-4" />
                      Add
                    </button>
                  </div>
                </li>
              );
            })}
            {sellable.length === 0 && (
              <li className="px-4 py-12 text-center text-sm text-slate-500">
                {query ? "No sellable medicines match your search." : "No medicines in stock to sell."}
              </li>
            )}
          </ul>
        </section>

        {/* Cart */}
        <section className="flex flex-col rounded-2xl border border-slate-200/80 bg-white shadow-sm lg:col-span-2">
          {editing ? (
            <header className="flex items-center justify-between gap-3 border-b border-violet-200 bg-violet-50 px-4 py-3">
              <div>
                <h2 className="font-semibold text-violet-900">Editing bill {formatBillNo(editing.bill.id)}</h2>
                <p className="text-xs text-violet-700">Stock moves by the difference when you save</p>
              </div>
              <button
                onClick={resetForm}
                disabled={busy}
                className="rounded-lg border border-violet-300 bg-white px-3 py-1.5 text-sm font-medium text-violet-800 hover:bg-violet-100"
              >
                Cancel edit
              </button>
            </header>
          ) : (
            <header className="border-b border-slate-100 px-4 py-3">
              <h2 className="font-semibold text-slate-900">Current bill</h2>
            </header>
          )}
          <div className="grid grid-cols-2 gap-2 p-4">
            <input
              value={patient.name}
              onChange={(e) => setP({ name: e.target.value })}
              placeholder="Patient name *"
              aria-label="Patient name"
              maxLength={200}
              className={`col-span-2 ${field}`}
            />
            <div className="col-span-2">
              <input
                value={patient.phone}
                onChange={(e) => setP({ phone: e.target.value })}
                placeholder={phoneOptional ? "Phone number" : "Phone number *"}
                aria-label="Phone number"
                inputMode="tel"
                maxLength={20}
                className={field}
              />
              <PatientMatches
                phone={patient.phone}
                name={patient.name}
                onPick={(p) =>
                  setP({ name: p.name, age: p.age != null ? String(p.age) : patient.age, gender: p.gender ?? patient.gender })
                }
              />
            </div>
            <input
              type="number"
              min={0}
              max={150}
              value={patient.age}
              onChange={(e) => setP({ age: e.target.value })}
              placeholder="Age"
              className={field}
            />
            <select
              value={patient.gender}
              onChange={(e) => setP({ gender: e.target.value as Gender | "" })}
              aria-label="Gender"
              className={field}
            >
              <option value="">Gender</option>
              <option value="M">Male</option>
              <option value="F">Female</option>
              <option value="O">Other</option>
            </select>
            <input
              value={patient.doctor}
              onChange={(e) => setP({ doctor: e.target.value })}
              placeholder="Doctor name"
              className={field}
            />
            <select
              value={patient.paymentMode}
              onChange={(e) => setP({ paymentMode: e.target.value as PaymentMode })}
              aria-label="Payment mode"
              className={field}
            >
              {PAYMENT_MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <input
              value={patient.address}
              onChange={(e) => setP({ address: e.target.value })}
              placeholder="Address"
              className={`col-span-2 ${field}`}
            />
          </div>
          <ul className="flex-1 divide-y divide-slate-100 border-y border-slate-100">
            {lines.map((l) => (
              <li key={l.medicineId} className="px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{l.medicine.name}</p>
                    <p className="text-xs text-slate-500">
                      <span className="font-mono">{l.medicine.batchNo}</span> · {formatPrice(l.price)} each
                    </p>
                  </div>
                  <button
                    onClick={() => setQty(l.medicineId, 0)}
                    aria-label={`Remove ${l.medicine.name}`}
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Icon d="M6 6l12 12M18 6L6 18" className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <div className="inline-flex items-center rounded-lg border border-slate-300">
                    <button
                      onClick={() => setQty(l.medicineId, l.quantity - 1)}
                      className="px-2.5 py-1 text-slate-600 hover:bg-slate-50"
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={available(l.medicineId)}
                      value={l.quantity}
                      onChange={(e) => setQty(l.medicineId, Number(e.target.value))}
                      className="w-14 border-x border-slate-300 py-1 text-center text-sm tabular-nums outline-none"
                    />
                    <button
                      onClick={() => setQty(l.medicineId, l.quantity + 1)}
                      disabled={l.quantity >= available(l.medicineId)}
                      className="px-2.5 py-1 text-slate-600 hover:bg-slate-50 disabled:text-slate-300"
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>
                  <span className="text-sm font-medium tabular-nums text-slate-900">{formatPrice(l.amount)}</span>
                </div>
              </li>
            ))}
            {editing?.kept.map((i, idx) => (
              <li key={`kept${idx}`} className="px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{i.name}</p>
                    <p className="text-xs text-slate-500">
                      <span className="font-mono">{i.batchNo}</span> · {i.quantity} × {formatPrice(i.price)} · batch deleted,
                      can&apos;t be changed
                    </p>
                  </div>
                  <span className="text-sm font-medium tabular-nums text-slate-900">{formatPrice(i.price * i.quantity)}</span>
                </div>
              </li>
            ))}
            {charges.map((c) => (
              <li key={c.key} className="px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{c.description}</p>
                    <p className="text-xs text-slate-500">{c.category}</p>
                  </div>
                  <button
                    onClick={() => removeCharge(c.key)}
                    aria-label={`Remove ${c.description}`}
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Icon d="M6 6l12 12M18 6L6 18" className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs text-slate-500">
                    {c.category === "Room" ? "Days" : "Qty"}
                    <input
                      type="number"
                      min={1}
                      value={c.quantity}
                      onChange={(e) => updateCharge(c.key, { quantity: Math.max(1, Math.floor(Number(e.target.value)) || 1) })}
                      className="w-14 rounded-md border border-slate-300 py-1 text-center text-sm tabular-nums outline-none"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-slate-500">
                    ₹
                    <input
                      type="number"
                      min={0}
                      value={c.price}
                      onChange={(e) => updateCharge(c.key, { price: Math.max(0, Number(e.target.value) || 0) })}
                      className="w-24 rounded-md border border-slate-300 px-2 py-1 text-right text-sm tabular-nums outline-none"
                      aria-label={`${c.description} amount`}
                    />
                  </label>
                  <span className="text-sm font-medium tabular-nums text-slate-900">{formatPrice(c.price * c.quantity)}</span>
                </div>
              </li>
            ))}
            {lines.length === 0 && charges.length === 0 && !editing?.kept.length && (
              <li className="px-4 py-10 text-center text-sm text-slate-500">
                Add medicines from the list, or consultation, lab and hospital charges below
              </li>
            )}
          </ul>
          <div className="space-y-3 p-4">
            <label className="flex items-center justify-between gap-3">
              <span className="text-sm text-slate-600">
                Discount (₹) <span className="text-xs text-slate-400">optional</span>
              </span>
              <input
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                placeholder="0"
                className={`w-28 rounded-md border px-2 py-1 text-right text-sm tabular-nums outline-none focus:ring-2 focus:ring-brand-500 ${
                  discountError ? "border-red-400" : "border-slate-300"
                }`}
              />
            </label>
            {discountError && <p className="text-xs text-red-600">{discountError}</p>}
            {discount > 0 && !discountError && (
              <div className="space-y-1 text-sm text-slate-600">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatPrice(subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Discount</span>
                  <span className="tabular-nums text-emerald-700">−{formatPrice(discount)}</span>
                </div>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">
                Total ({units} units{charges.length ? `, ${charges.length} charge${charges.length === 1 ? "" : "s"}` : ""})
              </span>
              <span className="text-xl font-semibold tabular-nums text-slate-900">
                {formatPrice(discountError ? subtotal : subtotal - discount)}
              </span>
            </div>
            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <button
              onClick={checkout}
              disabled={busy || (lines.length === 0 && charges.length === 0 && !editing?.kept.length) || discountError !== null}
              className="w-full rounded-lg bg-linear-to-b from-brand-500 to-brand-600 shadow-md shadow-brand-600/25 px-4 py-2.5 text-sm font-medium text-white hover:from-brand-600 hover:to-brand-700 disabled:opacity-50"
            >
              {editing ? (busy ? "Saving…" : "Save changes") : busy ? "Completing…" : "Complete bill"}
            </button>
          </div>
        </section>
      </div>

      <BillChargesPanel onAdd={addCharge} />

      {/* All bills */}
      <section className="mt-6 rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <header className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-semibold text-slate-900">Bills</h2>
          <input
            value={billQuery}
            onChange={(e) => {
              setBillQuery(e.target.value);
              setBillPage(1);
            }}
            aria-label="Search bills"
            placeholder="Search by bill no., patient, patient ID, phone or doctor"
            className={`${field} sm:max-w-sm`}
          />
        </header>
        {billsError && (
          <p className="m-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">Couldn&apos;t load bills: {billsError}</p>
        )}
        {notice && (
          <div className="flex items-start justify-between gap-3 border-b border-emerald-100 bg-emerald-50 px-5 py-3 text-sm text-emerald-800">
            <span>{notice}</span>
            <button onClick={() => setNotice(null)} aria-label="Dismiss" className="text-emerald-700 hover:text-emerald-900">
              <Icon d="M6 6l12 12M18 6L6 18" className="h-4 w-4" />
            </button>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Bill No.</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 text-right font-semibold">Items</th>
                <th className="px-4 py-3 text-right font-semibold">Total</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bills?.items.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">
                    {formatBillNo(b.id)}
                    {b.editCount > 0 && (
                      <span className="ml-1.5 rounded-full bg-violet-50 px-1.5 py-0.5 font-sans text-[11px] font-medium text-violet-700 ring-1 ring-inset ring-violet-600/20">
                        Edited
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">{new Date(b.createdAt).toLocaleString("en-IN")}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                    {b.customerName ?? "—"}
                    {b.patientId && <span className="block font-mono text-xs text-slate-500">{formatPatientId(b.patientId)}</span>}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700">{b.items.length + (b.charges?.length ?? 0)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums text-slate-900">
                    {formatPrice(b.total)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => setReceipt(b)}
                      className="rounded-md px-2 py-1 text-sm font-medium text-brand-700 hover:bg-brand-50"
                    >
                      View
                    </button>
                    <EditAction
                      bill={b}
                      direct={editsDirectly}
                      request={myRequests.get(b.id)}
                      isEditing={editing?.bill.id === b.id}
                      onEdit={() => startEdit(b)}
                      onRequest={() => setRequesting(b)}
                    />
                    {canDelete && (
                      <button
                        onClick={() => setDeleting(b)}
                        className="ml-1 rounded-md px-2 py-1 text-sm font-medium text-red-600 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {bills?.items.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    {billSearch ? "No bills match your search." : "No bills yet"}
                  </td>
                </tr>
              )}
              {bills === null && !billsError && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">Loading…</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {bills && (
          <Pagination page={bills.page} pageSize={bills.pageSize} total={bills.total} onChange={setBillPage} />
        )}
      </section>

      {receipt && <Receipt bill={receipt} onClose={() => setReceipt(null)} />}

      {requesting && (
        <RequestEditDialog
          bill={requesting}
          onCancel={() => setRequesting(null)}
          onSent={(r) => {
            setMyRequests((m) => new Map(m).set(r.billId, r));
            setNotice(`Edit request for ${formatBillNo(r.billId)} sent to the admins. You'll be notified when they decide.`);
            setRequesting(null);
          }}
        />
      )}

      {deleting && (
        <DeleteBillDialog
          bill={deleting}
          onCancel={() => setDeleting(null)}
          onConfirm={async (restock) => {
            const result = await deleteBill(deleting.id, restock);
            setBillsVersion((v) => v + 1);
            if (receipt?.id === deleting.id) setReceipt(null);
            if (editing?.bill.id === deleting.id) resetForm();
            setNotice(
              `Bill ${formatBillNo(deleting.id)} deleted.` +
                (restock
                  ? ` ${result.restockedUnits} unit${result.restockedUnits === 1 ? "" : "s"} returned to stock.` +
                    (result.skippedLines
                      ? ` ${result.skippedLines} item${result.skippedLines === 1 ? "" : "s"} skipped because the medicine batch no longer exists.`
                      : "")
                  : " Stock was not changed."),
            );
            setDeleting(null);
          }}
        />
      )}
    </div>
  );
}

/** The edit action on a bill row: direct for admins and developers, request-based otherwise. */
function EditAction({
  bill,
  direct,
  request,
  isEditing,
  onEdit,
  onRequest,
}: {
  bill: Bill;
  direct: boolean;
  request: EditRequest | undefined;
  isEditing: boolean;
  onEdit: () => void;
  onRequest: () => void;
}) {
  const button = "ml-1 rounded-md px-2 py-1 text-sm font-medium";
  if (isEditing) return <span className={`${button} text-violet-700`}>Editing…</span>;
  if (direct) {
    return (
      <button onClick={onEdit} className={`${button} text-violet-700 hover:bg-violet-50`}>
        Edit
      </button>
    );
  }
  if (request?.status === "pending") {
    return (
      <span className={`${button} inline-block text-amber-700`} title={`Requested ${timeAgo(request.createdAt)}: ${request.reason}`}>
        Edit requested
      </span>
    );
  }
  if (request?.status === "approved") {
    return (
      <button
        onClick={onEdit}
        title={`Approved by ${request.decidedByName}${request.expiresAt ? `; usable until ${timeAgo(request.expiresAt)}` : ""}`}
        className={`${button} bg-emerald-50 text-emerald-700 hover:bg-emerald-100`}
      >
        Edit bill
      </button>
    );
  }
  return (
    <>
      {request?.status === "rejected" && (
        <span
          className="ml-1 text-xs font-medium text-red-600"
          title={`Rejected by ${request.decidedByName}${request.decisionNote ? `: ${request.decisionNote}` : ""}`}
        >
          Rejected
        </span>
      )}
      <button onClick={onRequest} className={`${button} text-slate-700 hover:bg-slate-100`} aria-label={`Request to edit ${formatBillNo(bill.id)}`}>
        Request edit
      </button>
    </>
  );
}

/** Asks the admins and developers for permission to edit a bill. */
function RequestEditDialog({
  bill,
  onCancel,
  onSent,
}: {
  bill: Bill;
  onCancel: () => void;
  onSent: (r: EditRequest) => void;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      onSent(await editRequestsApi.create(bill.id, reason.trim()));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={busy ? undefined : onCancel} />
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-lg font-semibold text-slate-900">Request to edit {formatBillNo(bill.id)}</h2>
        <p className="mt-1 text-sm text-slate-600">
          {bill.customerName ? `${bill.customerName} · ` : ""}
          {formatPrice(bill.total)}. An admin or developer will approve or reject it; once approved you can edit the
          bill once within 24 hours.
        </p>
        <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="edit-reason">
          What needs to change?
        </label>
        <textarea
          id="edit-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={500}
          rows={3}
          placeholder="e.g. Wrong quantity of Paracetamol, should be 1 strip"
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-500"
        />
        {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <div className="mt-5 flex justify-end gap-3">
          <button
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            onClick={send}
            disabled={busy || !reason.trim()}
            className="rounded-lg bg-linear-to-b from-brand-500 to-brand-600 px-4 py-2 text-sm font-medium text-white shadow-md shadow-brand-600/25 hover:from-brand-600 hover:to-brand-700 disabled:opacity-50"
          >
            {busy ? "Sending…" : "Send request"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Earlier versions of an edited bill, shown in the bill viewer. */
function EditHistory({ bill }: { bill: Bill }) {
  const [open, setOpen] = useState(false);
  const [revisions, setRevisions] = useState<BillRevision[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const toggle = () => {
    setOpen((o) => !o);
    if (revisions === null) billsApi.revisions(bill.id).then(setRevisions, (e) => setError((e as Error).message));
  };

  return (
    <div className="relative">
      <button
        onClick={toggle}
        aria-expanded={open}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 text-sm font-medium text-violet-800 hover:bg-violet-100"
      >
        Edited {bill.editCount}× · History
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-20 mt-2 w-80 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-lg">
            <p className="px-1 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Edit history</p>
            {error && <p className="text-sm text-red-700">{error}</p>}
            {revisions === null && !error && <p className="px-1 text-sm text-slate-400">Loading…</p>}
            <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
              {revisions?.map((r) => (
                <li key={r.id} className="px-1 py-2 text-sm">
                  <p className="font-medium text-slate-900">
                    Edit {r.revision} · {r.editedByName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {timeAgo(r.createdAt)} · {formatPrice(r.totalBefore)} → {formatPrice(r.totalAfter)}
                  </p>
                  <p className="text-xs text-slate-500">
                    Before: {r.snapshot.items.map((i) => `${i.name} × ${i.quantity}`).join(", ") || "no medicines"}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

/** Confirmation for deleting a bill (admins and developers only). */
function DeleteBillDialog({
  bill,
  onCancel,
  onConfirm,
}: {
  bill: Bill;
  onCancel: () => void;
  onConfirm: (restock: boolean) => Promise<void>;
}) {
  const [restock, setRestock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const units = bill.items.reduce((n, i) => n + i.quantity, 0);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm(restock);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={busy ? undefined : onCancel} />
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start gap-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
            <Icon d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 002 2h8a2 2 0 002-2l1-12M9 7V4h6v3" className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Delete bill {formatBillNo(bill.id)}?</h2>
            <p className="mt-1 text-sm text-slate-600">
              {bill.customerName ? `${bill.customerName} · ` : ""}
              {bill.items.length} item{bill.items.length === 1 ? "" : "s"} · {formatPrice(bill.total)}. This can&apos;t be
              undone.
            </p>
          </div>
        </div>

        <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <input
            type="checkbox"
            checked={restock}
            onChange={(e) => setRestock(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-brand-600"
          />
          <span>
            <span className="block text-sm font-medium text-slate-900">Return items to stock</span>
            <span className="block text-xs text-slate-500">
              Adds the {units} sold unit{units === 1 ? "" : "s"} back to their batches. Untick if the medicines were
              actually handed over.
            </span>
          </span>
        </label>

        {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <div className="mt-6 flex justify-end gap-3">
          <button
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            onClick={confirm}
            disabled={busy}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
          >
            {busy ? "Deleting…" : "Delete bill"}
          </button>
        </div>
      </div>
    </div>
  );
}

const pad2 = (n: number) => String(n).padStart(2, "0");
const billDate = (iso: string) => {
  const d = new Date(iso);
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
};
// Expiry printed as MM/YY, the usual pharmacy-bill convention.
const expiryShort = (date: string | null) => (date ? `${date.slice(5, 7)}/${date.slice(2, 4)}` : "");
const money = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type PrintMode = "template" | "plain";

/** Small dropdown used for the Download and Print actions. */
function ActionMenu({
  label,
  icon,
  primary,
  disabled,
  items,
}: {
  label: string;
  icon: string;
  primary?: boolean;
  disabled?: boolean;
  items: { label: string; hint: string; icon: string; onSelect: () => void }[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-sm font-medium shadow-sm transition-colors disabled:opacity-60 ${
          primary
            ? "bg-linear-to-b from-brand-500 to-brand-600 shadow-md shadow-brand-600/25 text-white hover:from-brand-600 hover:to-brand-700"
            : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
        }`}
      >
        <Icon d={icon} className="h-4 w-4" />
        <span className="hidden sm:inline">{label}</span>
        <Icon d="M6 9l6 6 6-6" className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div
            role="menu"
            className="absolute right-0 z-20 mt-2 w-64 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-lg"
          >
            {items.map((item) => (
              <button
                key={item.label}
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
                className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-slate-50"
              >
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <Icon d={item.icon} className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-sm font-medium text-slate-900">{item.label}</span>
                  <span className="block text-xs text-slate-500">{item.hint}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

const icons = {
  print: "M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z",
  download: "M12 4v12m0 0l-4-4m4 4l4-4M5 20h14",
  pdf: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h4M10 17h4",
  csv: "M4 4h16v16H4zM4 10h16M4 15h16M10 4v16",
  template: "M4 4h16v16H4zM4 9h16M4 16h16",
  plain: "M8 8h8M8 12h8M8 16h5",
  close: "M6 6l12 12M18 6L6 18",
};

/**
 * Bill viewer. On screen the bill shows the full letterhead template at a zoomed-out A4 size.
 * Print offers two modes: with the template, or without it — the template elements are then
 * hidden but keep their space, so the details line up with pre-printed letterhead paper.
 */
function Receipt({ bill, onClose }: { bill: Bill; onClose: () => void }) {
  const ageGender = [bill.patientAge != null ? `${bill.patientAge}Y` : "", bill.patientGender ?? ""]
    .filter(Boolean)
    .join("/");
  const cell = "border border-slate-400 px-2 py-1.5";
  const sheetRef = useRef<HTMLElement>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [zoom, setZoom] = useState(0.5);
  const changeZoom = (step: number) => setZoom((z) => Math.min(1, Math.max(0.3, Math.round((z + step) * 100) / 100)));
  const [printMode, setPrintMode] = useState<PrintMode>("plain");
  const [exportError, setExportError] = useState<string | null>(null);

  // Esc closes the viewer; the page behind doesn't scroll while it's open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const print = (mode: PrintMode) => {
    flushSync(() => setPrintMode(mode));
    window.print();
  };

  const savePdf = async () => {
    if (!sheetRef.current) return;
    // Render at 100% before capturing so the preview zoom never affects the PDF.
    flushSync(() => setPdfBusy(true));
    setExportError(null);
    try {
      await downloadBillPdf(sheetRef.current, bill);
    } catch {
      setExportError("Couldn't create the PDF. Please try again.");
    } finally {
      setPdfBusy(false);
    }
  };

  const iconBtn =
    "flex h-9 w-9 items-center justify-center text-slate-600 hover:bg-slate-100 disabled:text-slate-300 disabled:hover:bg-transparent";

  // Portalled to <body> so print CSS can hide the rest of the app with display:none,
  // which lets long bills flow onto multiple pages.
  return createPortal(
    <div
      data-print={printMode}
      role="dialog"
      aria-modal="true"
      aria-label={`Bill ${formatBillNo(bill.id)}`}
      className="print-root fixed inset-0 z-50 flex flex-col bg-slate-900/60 backdrop-blur-sm print:static print:block print:bg-transparent print:backdrop-blur-none"
    >
      {/* Toolbar */}
      <header className="flex shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 shadow-sm sm:px-6 print:hidden">
        <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 sm:flex">
          <Icon d={icons.pdf} className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-semibold text-slate-900">
            <span className="truncate">Bill {formatBillNo(bill.id)}</span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
              Paid
            </span>
          </p>
          <p className="truncate text-xs text-slate-500">
            {[bill.customerName, billDate(bill.createdAt), formatPrice(bill.total)].filter(Boolean).join(" · ")}
          </p>
        </div>

        {bill.editCount > 0 && <EditHistory bill={bill} />}

        <div className="hidden items-center overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm md:flex">
          <button onClick={() => changeZoom(-0.1)} disabled={zoom <= 0.3} aria-label="Zoom out" className={iconBtn}>
            <Icon d="M5 12h14" className="h-4 w-4" />
          </button>
          <span className="w-12 border-x border-slate-200 text-center text-xs font-medium leading-9 tabular-nums text-slate-700">
            {Math.round(zoom * 100)}%
          </span>
          <button onClick={() => changeZoom(0.1)} disabled={zoom >= 1} aria-label="Zoom in" className={iconBtn}>
            <Icon d="M12 5v14M5 12h14" className="h-4 w-4" />
          </button>
        </div>

        <span className="hidden h-6 w-px bg-slate-200 md:block" />

        <ActionMenu
          label={pdfBusy ? "Preparing…" : "Download"}
          icon={icons.download}
          disabled={pdfBusy}
          items={[
            { label: "PDF document", hint: "A4 bill with letterhead and logo", icon: icons.pdf, onSelect: savePdf },
            {
              label: "CSV spreadsheet",
              hint: "Bill details and items for Excel",
              icon: icons.csv,
              onSelect: () => downloadBillCsv(bill),
            },
          ]}
        />
        <ActionMenu
          label="Print"
          icon={icons.print}
          primary
          items={[
            {
              label: "With template",
              hint: "Logo, letterhead and footer on plain paper",
              icon: icons.template,
              onSelect: () => print("template"),
            },
            {
              label: "Without template",
              hint: "Details and table only, for pre-printed paper",
              icon: icons.plain,
              onSelect: () => print("plain"),
            },
          ]}
        />

        <button
          onClick={onClose}
          aria-label="Close"
          title="Close (Esc)"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
        >
          <Icon d={icons.close} className="h-5 w-5" />
        </button>
      </header>

      {/* Preview — clicking the grey area around the sheet closes the viewer */}
      <div
        className="flex-1 overflow-auto px-4 py-8 print:overflow-visible print:p-0"
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        {exportError && (
          <p className="mx-auto mb-4 max-w-md rounded-lg bg-red-50 px-3 py-2 text-center text-sm text-red-700 print:hidden">
            {exportError}
          </p>
        )}
        <div className="mx-auto w-fit print:w-auto">
          {/* Zoom applies to this wrapper only; print and PDF use the sheet at true A4 size. */}
          <div
            className="rounded-sm shadow-2xl ring-1 ring-black/5 print:rounded-none print:shadow-none print:ring-0 print:[zoom:1]!"
            style={{ zoom: pdfBusy ? 1 : zoom }}
          >
            <article
              ref={sheetRef}
              className="bill-sheet flex min-h-[297mm] w-[210mm] flex-col bg-white px-[12mm] py-[10mm] text-[13px] text-slate-900"
            >
              {/* Letterhead */}
              <header className="bill-template flex items-start gap-5 border-b-2 border-slate-800 pb-4">
                <Image src={business.logo} alt={business.logoAlt} width={110} height={110} className="shrink-0" loading="eager" />
                <div className="pt-2">
                  <p className="text-base font-bold">
                    {business.name} <span className="font-semibold">{business.tagline}</span>
                  </p>
                  <p className="mt-1">{business.address}</p>
                  <p>{business.phone}</p>
                </div>
              </header>

              {/* Information */}
              <section className="mt-4 grid grid-cols-2 gap-x-8 gap-y-1.5">
                <p>
                  <span className="font-semibold">Patient Name:</span> {bill.customerName ?? ""}
                </p>
                <p>
                  <span className="font-semibold">Bill Date:</span> {billDate(bill.createdAt)}
                </p>
                <p>
                  <span className="font-semibold">Age/Gender:</span> {ageGender}
                </p>
                <p>
                  <span className="font-semibold">Bill No:</span> {formatBillNo(bill.id)}
                </p>
                <p>
                  <span className="font-semibold">Doctor Name:</span> {bill.doctorName ?? ""}
                </p>
                <p>
                  <span className="font-semibold">Store:</span> {business.store}
                </p>
                {bill.patientPhone && (
                  <p>
                    <span className="font-semibold">Phone:</span> {bill.patientPhone}
                  </p>
                )}
                {bill.patientId && (
                  <p>
                    <span className="font-semibold">Patient ID:</span> {formatPatientId(bill.patientId)}
                  </p>
                )}
                <p className="col-start-2">
                  <span className="font-semibold">Bill Status:</span> PAID
                </p>
                {bill.patientAddress && (
                  <p className="col-span-2">
                    <span className="font-semibold">Address:</span> {bill.patientAddress}
                  </p>
                )}
              </section>

              {/* Items */}
              <table className="mt-4 w-full border-collapse">
                <thead>
                  <tr className="text-left text-xs font-bold uppercase">
                    <th className={`${cell} w-12`}>S.No</th>
                    <th className={cell}>Item Name</th>
                    <th className={cell}>Batch No</th>
                    <th className={cell}>Expiry</th>
                    <th className={`${cell} text-right`}>Quantity</th>
                    <th className={`${cell} text-right`}>MRP</th>
                    <th className={`${cell} text-right`}>Total Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {bill.items.map((i, idx) => (
                    <tr key={idx} className="break-inside-avoid">
                      <td className={cell}>{idx + 1}</td>
                      <td className={cell}>{i.name}</td>
                      <td className={`${cell} font-mono text-xs`}>{i.batchNo}</td>
                      <td className={cell}>{expiryShort(i.expiryDate)}</td>
                      <td className={`${cell} text-right tabular-nums`}>{i.quantity}</td>
                      <td className={`${cell} text-right tabular-nums`}>{money(i.price)}</td>
                      <td className={`${cell} text-right tabular-nums`}>{money(i.price * i.quantity)}</td>
                    </tr>
                  ))}
                  {(bill.charges ?? []).map((c, idx) => (
                    <tr key={`c${idx}`} className="break-inside-avoid">
                      <td className={cell}>{bill.items.length + idx + 1}</td>
                      <td className={cell} colSpan={3}>
                        <span className="text-xs text-slate-600">{c.category}:</span> {c.description}
                      </td>
                      <td className={`${cell} text-right tabular-nums`}>{c.quantity}</td>
                      <td className={`${cell} text-right tabular-nums`}>{money(c.price)}</td>
                      <td className={`${cell} text-right tabular-nums`}>{money(c.price * c.quantity)}</td>
                    </tr>
                  ))}
                  {bill.discount > 0 && (
                    <>
                      <tr>
                        <td className={`${cell} text-right`} colSpan={6}>
                          Subtotal
                        </td>
                        <td className={`${cell} text-right tabular-nums`}>{money(bill.total + bill.discount)}</td>
                      </tr>
                      <tr>
                        <td className={`${cell} text-right`} colSpan={6}>
                          Discount
                        </td>
                        <td className={`${cell} text-right tabular-nums`}>-{money(bill.discount)}</td>
                      </tr>
                    </>
                  )}
                  <tr className="font-bold">
                    <td className={`${cell} text-right`} colSpan={6}>
                      Total
                    </td>
                    <td className={`${cell} text-right tabular-nums`}>{money(bill.total)}</td>
                  </tr>
                  <tr>
                    <td className={cell} colSpan={7}>
                      <span className="font-semibold">Payment Mode:</span> {bill.paymentMode}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="h-10 shrink-0" />

              {/* Footer */}
              <footer className="bill-template mt-auto border-t-2 border-slate-800 pt-3 text-center text-xs">
                <p className="font-bold">{business.footer.name}</p>
                <p>{business.footer.address}</p>
                <p>{business.footer.contact}</p>
              </footer>
            </article>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
