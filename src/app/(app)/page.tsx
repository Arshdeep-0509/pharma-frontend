"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo } from "react";
import { useCurrentUser } from "@/components/AuthProvider";
import DailyReportCard from "@/components/DailyReportCard";
import { useInventory } from "@/components/InventoryProvider";
import InfoTip from "@/components/InfoTip";
import { Icon } from "@/components/Sidebar";
import { can, canManageUsers } from "@/lib/auth";
import {
  EXPIRY_WARNING_DAYS,
  LOW_STOCK_THRESHOLD,
  Medicine,
  daysUntil,
  formatDate,
  formatPrice,
} from "@/lib/medicines";

type Alert = {
  key: string;
  title: string;
  subtitle: string;
  info: string;
  empty: string;
  tone: { card: string; count: string; dot: string };
  items: Medicine[];
  detail: (m: Medicine) => string;
};

export default function DashboardPage() {
  const me = useCurrentUser();
  const { medicines } = useInventory();

  // Recomputed only when the inventory changes, not on every render.
  const { alerts, stats } = useMemo(() => {
    const totalUnits = medicines.reduce((sum, m) => sum + m.quantity, 0);
    const totalValue = medicines.reduce((sum, m) => sum + m.price * m.quantity, 0);

    const days = new Map(medicines.map((m) => [m.id, daysUntil(m.expiryDate)]));
    const d = (m: Medicine) => days.get(m.id)!;
    const byExpiry = (a: Medicine, b: Medicine) => a.expiryDate.localeCompare(b.expiryDate);
    const byQty = (a: Medicine, b: Medicine) => a.quantity - b.quantity;

    // Each check is independent: a batch that is both low and expiring appears in both lists.
    // Expired batches are excluded from the stock alerts since they can't be sold anyway.
    const alerts: Alert[] = [
      {
        key: "expired",
        title: "Expired",
        subtitle: "Past expiry date — remove from shelves",
        info: "Batches whose expiry date has passed. They can't be billed — remove them from the shelves and return or dispose of them.",
        empty: "No expired medicines",
        tone: { card: "border-red-200 bg-red-50", count: "text-red-700", dot: "bg-red-500" },
        items: medicines.filter((m) => d(m) < 0).sort(byExpiry),
        detail: (m) => `Expired ${-d(m)}d ago · ${m.quantity} units`,
      },
      {
        key: "expiring",
        title: "Expiring soon",
        subtitle: `Expires within ${EXPIRY_WARNING_DAYS} days`,
        info: `Batches with stock left that expire within the next ${EXPIRY_WARNING_DAYS} days. Sell these first or return them to the supplier.`,
        empty: "Nothing expiring soon",
        tone: { card: "border-orange-200 bg-orange-50", count: "text-orange-700", dot: "bg-orange-500" },
        items: medicines.filter((m) => d(m) >= 0 && d(m) <= EXPIRY_WARNING_DAYS && m.quantity > 0).sort(byExpiry),
        detail: (m) => (d(m) === 0 ? "Expires today" : `${d(m)}d left`) + ` · ${m.quantity} units`,
      },
      {
        key: "out",
        title: "Out of stock",
        subtitle: "No units left — reorder now",
        info: "Unexpired batches with 0 units left. Reorder to restock. (Expired batches are listed under Expired instead.)",
        empty: "No medicines out of stock",
        tone: { card: "border-slate-300 bg-slate-100", count: "text-slate-800", dot: "bg-slate-500" },
        items: medicines.filter((m) => m.quantity === 0 && d(m) >= 0).sort((a, b) => a.name.localeCompare(b.name)),
        detail: () => "0 units",
      },
      {
        key: "low",
        title: "Going out of stock",
        subtitle: `Below ${LOW_STOCK_THRESHOLD} units`,
        info: `Unexpired batches with fewer than ${LOW_STOCK_THRESHOLD} units left. Reorder soon to avoid running out.`,
        empty: "All medicines are well stocked",
        tone: { card: "border-amber-200 bg-amber-50", count: "text-amber-700", dot: "bg-amber-500" },
        items: medicines.filter((m) => m.quantity > 0 && m.quantity < LOW_STOCK_THRESHOLD && d(m) >= 0).sort(byQty),
        detail: (m) => `${m.quantity} units left`,
      },
    ];

    const needsAttention = new Set(alerts.flatMap((a) => a.items.map((m) => m.id))).size;

    const stats = [
      {
        label: "Medicine batches",
        info: "Number of medicine batches in inventory. The same medicine with different batch numbers is counted separately.",
        value: medicines.length.toLocaleString("en-IN"),
        icon: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4",
        chip: "bg-brand-50 text-brand-600",
      },
      {
        label: "Total units in stock",
        info: "Sum of the quantity of every batch, including expired stock that hasn't been removed yet.",
        value: totalUnits.toLocaleString("en-IN"),
        icon: "M4 6h16M4 12h16M4 18h10",
        chip: "bg-accent-50 text-accent-600",
      },
      {
        label: "Inventory value",
        info: "Price × quantity added up for every batch, including expired stock.",
        value: formatPrice(totalValue),
        icon: "M7 5h10M7 9h10M10 5c3 0 5 1.5 5 4s-2 4-5 4H7l7 6",
        chip: "bg-emerald-50 text-emerald-600",
      },
      {
        label: "Batches needing attention",
        info: "Batches in at least one alert below (expired, expiring soon, out of stock or going out of stock). A batch in several alerts is counted once.",
        value: String(needsAttention),
        icon: "M12 9v4m0 4h.01M10.3 3.9L2.5 17.5A2 2 0 004.2 20.5h15.6a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z",
        chip: "bg-amber-50 text-amber-600",
      },
    ];

    return { alerts, stats };
  }, [medicines]);

  // The stock overview is only for people with stock access.
  if (!can(me, "stock")) return <Welcome name={me.fullName} physio={can(me, "physio")} />;

  return (
    <div>
      {/* Welcome banner */}
      <section className="relative overflow-hidden rounded-2xl bg-linear-to-br from-brand-700 via-brand-600 to-brand-500 px-6 py-7 text-white shadow-lg shadow-brand-700/20 sm:px-8">
        <div className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-20 right-24 h-44 w-44 rounded-full bg-white/5" />
        <div className="relative flex items-center justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-100">Pharmacy dashboard</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Dr PRABHU LIFE Multispeciality Hospital</h1>
            <p className="mt-1 text-sm text-brand-100">Manikonda · Overview of your pharmacy inventory</p>
          </div>
          <Image
            src="/logo.webp"
            alt=""
            width={96}
            height={96}
            className="hidden shrink-0 rounded-full bg-white shadow-xl ring-4 ring-white/30 sm:block"
          />
        </div>
      </section>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
          >
            <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${s.chip}`}>
              <Icon d={s.icon} className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm text-slate-500">{s.label}</p>
                <InfoTip label={s.label} text={s.info} />
              </div>
              <p className="mt-0.5 truncate text-2xl font-bold tabular-nums text-slate-900">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      <h2 className="mt-8 text-lg font-semibold text-slate-900">Alerts</h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {alerts.map((a) => (
          <div
            key={a.key}
            className={`relative rounded-2xl border p-4 transition-shadow hover:shadow-md ${a.tone.card}`}
          >
            {/* Whole card links to its list; the info icon sits above the link. */}
            <a href={`#alert-${a.key}`} className="absolute inset-0 rounded-2xl" aria-label={`View ${a.title} list`} />
            <div className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${a.tone.dot}`} />
              <p className="text-sm font-medium text-slate-700">{a.title}</p>
              <span className="relative z-10">
                <InfoTip label={a.title} text={a.info} />
              </span>
            </div>
            <p className={`mt-2 text-3xl font-semibold tabular-nums ${a.tone.count}`}>{a.items.length}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {alerts.map((a) => (
          <section
            key={a.key}
            id={`alert-${a.key}`}
            className="scroll-mt-20 rounded-2xl border border-slate-200/80 bg-white shadow-sm"
          >
            <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className={`h-2.5 w-2.5 rounded-full ${a.tone.dot}`} />
                <div>
                  <h3 className="font-semibold text-slate-900">
                    {a.title} <span className="font-normal text-slate-400">({a.items.length})</span>
                  </h3>
                  <p className="text-xs text-slate-500">{a.subtitle}</p>
                </div>
              </div>
              <Link href="/stock" className="text-sm font-medium text-brand-700 hover:text-brand-800">
                View stock →
              </Link>
            </header>
            <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
              {a.items.length === 0 ? (
                <li className="px-5 py-10 text-center text-sm text-slate-500">{a.empty}</li>
              ) : (
                a.items.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-4 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{m.name}</p>
                      <p className="truncate text-xs text-slate-500">
                        Batch {m.batchNo} · Exp {formatDate(m.expiryDate)}
                      </p>
                    </div>
                    <p className={`shrink-0 text-right text-xs font-medium tabular-nums ${a.tone.count}`}>
                      {a.detail(m)}
                    </p>
                  </li>
                ))
              )}
            </ul>
          </section>
        ))}
      </div>

      {/* Shows who changed stock, so only for admins and developers (as is the API). */}
      {canManageUsers(me) && <DailyReportCard />}
    </div>
  );
}

/** Dashboard for people without stock access, e.g. physiotherapists. */
function Welcome({ name, physio }: { name: string; physio: boolean }) {
  return (
    <section className="relative overflow-hidden rounded-2xl bg-linear-to-br from-brand-700 via-brand-600 to-brand-500 px-6 py-12 text-white shadow-lg shadow-brand-700/20 sm:px-10">
      <div className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-white/10" />
      <div className="pointer-events-none absolute -bottom-20 right-24 h-44 w-44 rounded-full bg-white/5" />
      <div className="relative flex items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Hi, {name}</h1>
          <p className="mt-3 max-w-xl text-base text-brand-100">
            Use the menu to open the pages you have access to.
          </p>
          {physio && (
            <Link
              href="/physiotherapy"
              className="mt-5 inline-flex rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-brand-700 shadow hover:bg-brand-50"
            >
              Open Physiotherapy
            </Link>
          )}
        </div>
        <Image
          src="/logo.webp"
          alt=""
          width={96}
          height={96}
          className="hidden shrink-0 rounded-full bg-white shadow-xl ring-4 ring-white/30 sm:block"
        />
      </div>
    </section>
  );
}
