"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useCurrentUser, useAuth } from "@/components/AuthProvider";
import { BELL, useNotifications } from "@/components/NotificationsProvider";
import FullscreenToggle from "@/components/FullscreenToggle";
import { Permission, can, canManageUsers, loginId, roleLabel } from "@/lib/auth";

const nav: {
  href: string;
  label: string;
  icon: string;
  managersOnly?: boolean;
  permission?: Permission;
  /** Shows the unread notification count. */
  badge?: boolean;
}[] = [
  {
    href: "/",
    label: "Dashboard",
    icon: "M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z",
  },
  {
    href: "/stock",
    label: "Stock Management",
    permission: "stock",
    icon: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4",
  },
  {
    href: "/stock-history",
    label: "Stock History",
    icon: "M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
    managersOnly: true,
  },
  {
    href: "/billing",
    label: "Billing",
    permission: "billing",
    icon: "M9 7h6M9 11h6M9 15h4M6 3h12v18l-3-2-3 2-3-2-3 2V3z",
  },
  {
    href: "/lab-reports",
    label: "Lab Reports",
    permission: "lab",
    icon: "M9 3h6M10 3v6l-5 9a2 2 0 001.8 3h10.4a2 2 0 001.8-3l-5-9V3M7.5 15h9",
  },
  {
    href: "/physiotherapy",
    label: "Physiotherapy",
    permission: "physio",
    icon: "M12 6a2 2 0 100-4 2 2 0 000 4zM4 9l8 1 8-1M12 10v5M12 15l-4 6M12 15l4 6",
  },
  {
    href: "/patients",
    label: "Patients",
    icon: "M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z",
    managersOnly: true,
  },
  {
    href: "/notifications",
    label: "Notifications",
    icon: BELL,
    badge: true,
  },
  {
    href: "/users",
    label: "Users",
    icon: "M16 19v-1a4 4 0 00-4-4H6a4 4 0 00-4 4v1M9 10a3 3 0 100-6 3 3 0 000 6zM22 19v-1a4 4 0 00-3-3.87M16 4.13a3 3 0 010 5.74",
    managersOnly: true,
  },
];

export function Icon({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d={d} />
    </svg>
  );
}

const hospital = {
  name: "Dr PRABHU LIFE",
  type: "MULTISPECIALITY HOSPITAL",
  place: "MANIKONDA",
};

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const me = useCurrentUser();
  const { logout } = useAuth();
  const { unread } = useNotifications();
  const items = nav.filter(
    (item) => (!item.managersOnly || canManageUsers(me)) && (!item.permission || can(me, item.permission)),
  );

  const signOut = async () => {
    await logout();
    router.replace("/login");
  };

  const links = (
    <nav className="flex flex-col gap-1 px-3 py-4">
      <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Menu</p>
      {items.map((item) => {
        const active = item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setOpen(false)}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
              active
                ? "bg-linear-to-r from-brand-600 to-brand-500 text-white shadow-md shadow-brand-600/25"
                : "text-slate-600 hover:bg-brand-50 hover:text-brand-700"
            }`}
          >
            <Icon d={item.icon} />
            <span className="flex-1">{item.label}</span>
            {item.badge && unread > 0 && (
              <span
                className={`min-w-5 rounded-full px-1.5 py-0.5 text-center text-[11px] font-semibold tabular-nums ${
                  active ? "bg-white text-brand-700" : "bg-red-500 text-white"
                }`}
                aria-label={`${unread} unread`}
              >
                {unread > 99 ? "99+" : unread}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const brand = (
    <div className="relative flex flex-col items-center overflow-hidden border-b border-slate-100 px-5 pb-5 pt-6 text-center">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-linear-to-b from-brand-50 to-transparent" />
      <Image
        src="/logo.webp"
        alt="Rapha Medical Services logo"
        width={84}
        height={84}
        className="relative rounded-full bg-white shadow-lg shadow-brand-900/15 ring-4 ring-white"
        loading="eager"
      />
      <p className="relative mt-3 text-lg font-extrabold leading-tight tracking-wide text-brand-800">{hospital.name}</p>
      <p className="relative mt-0.5 text-[11px] font-semibold tracking-wider text-accent-700">{hospital.type}</p>
      <p className="relative text-[11px] font-medium tracking-[0.3em] text-slate-400">{hospital.place}</p>
    </div>
  );

  const footer = (
    <div className="mt-auto border-t border-slate-100">
      <div className="flex items-center gap-3 px-4 pt-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-brand-500 to-brand-700 text-sm font-semibold text-white">
          {me.fullName.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900">{me.fullName}</p>
          <p className="truncate text-xs text-slate-500">
            {roleLabel(me.role)} · {loginId(me)}
          </p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 px-3 py-3">
        <button
          type="button"
          onClick={signOut}
          className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-brand-50 hover:text-brand-700"
        >
          <Icon d="M15 17l5-5-5-5M20 12H9M12 21H5a2 2 0 01-2-2V5a2 2 0 012-2h7" className="h-4 w-4" />
          Sign out
        </button>
        <FullscreenToggle showLabel />
      </div>
    </div>
  );

  const panel = "flex flex-col border-r border-slate-200/80 bg-white";

  return (
    <>
      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-2.5 backdrop-blur lg:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <Image src="/logo.webp" alt="" width={36} height={36} className="rounded-full" loading="eager" />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-extrabold text-brand-800">{hospital.name}</p>
            <p className="truncate text-[10px] font-medium tracking-wider text-accent-700">
              {hospital.type}, {hospital.place}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center">
          <FullscreenToggle />
          <button
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            className="rounded-lg p-2 text-slate-600 hover:bg-brand-50 hover:text-brand-700"
          >
            <Icon d="M4 6h16M4 12h16M4 18h16" />
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className={`absolute inset-y-0 left-0 w-64 ${panel}`}>
            {brand}
            {links}
            {footer}
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className={`fixed inset-y-0 left-0 hidden w-64 lg:flex ${panel}`}>
        {brand}
        {links}
        {footer}
      </aside>
    </>
  );
}
