"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/AuthProvider";
import { InventoryProvider } from "@/components/InventoryProvider";
import { NotificationsProvider } from "@/components/NotificationsProvider";
import Sidebar from "@/components/Sidebar";
import { Permission, User, can, canManageUsers } from "@/lib/auth";

// Pages that need a page switch (or admin rights). Anyone else is sent back to the dashboard.
const guards: { prefix: string; allowed: (u: User) => boolean }[] = [
  { prefix: "/stock-history", allowed: canManageUsers },
  { prefix: "/patients", allowed: canManageUsers },
  { prefix: "/users", allowed: canManageUsers },
  ...(
    [
      ["/stock", "stock"],
      ["/billing", "billing"],
      ["/lab-reports", "lab"],
      ["/physiotherapy", "physio"],
    ] as [string, Permission][]
  ).map(([prefix, permission]) => ({ prefix, allowed: (u: User) => can(u, permission) })),
];

const canOpen = (u: User, path: string) =>
  guards.every((g) => !(path === g.prefix || path.startsWith(`${g.prefix}/`)) || g.allowed(u));

/** App shell for signed-in pages: redirects to /login when there is no session. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const blocked = !!user && !canOpen(user, pathname);

  useEffect(() => {
    if (user === null) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    else if (blocked) router.replace("/");
  }, [user, blocked, router, pathname]);

  // While redirecting, render nothing of the page so it doesn't load data it can't see.
  if (!user || blocked) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-100 border-t-brand-600" />
      </div>
    );
  }

  return (
    <NotificationsProvider>
      <Sidebar />
      <main className="lg:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <InventoryProvider>{children}</InventoryProvider>
        </div>
      </main>
    </NotificationsProvider>
  );
}
