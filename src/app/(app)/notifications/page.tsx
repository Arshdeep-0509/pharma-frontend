"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCurrentUser } from "@/components/AuthProvider";
import { useNotifications } from "@/components/NotificationsProvider";
import { editRequestsApi } from "@/lib/api";
import { canManageUsers } from "@/lib/auth";
import { formatBillNo, formatPrice } from "@/lib/medicines";
import { EditRequest, timeAgo } from "@/lib/notifications";

export default function NotificationsPage() {
  const isApprover = canManageUsers(useCurrentUser());
  const { items, unread, connected, requestsVersion, markRead, markAllRead } = useNotifications();

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Notifications</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-slate-500">
            <span className={`h-2 w-2 rounded-full ${connected ? "bg-emerald-500" : "bg-slate-300"}`} />
            {connected ? "Live: new notifications appear here straight away" : "Reconnecting…"}
          </p>
        </div>
      </div>

      {isApprover && <PendingRequests version={requestsVersion} />}

      <section className="mt-6 rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold text-slate-900">
            All notifications {unread > 0 && <span className="font-normal text-slate-400">({unread} unread)</span>}
          </h2>
          {unread > 0 && (
            <button onClick={markAllRead} className="text-sm font-medium text-brand-700 hover:text-brand-800">
              Mark all as read
            </button>
          )}
        </header>
        <ul className="divide-y divide-slate-100">
          {items.map((n) => (
            <li key={n.id} className={`flex items-start gap-3 px-5 py-4 ${n.readAt ? "" : "bg-brand-50/40"}`}>
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.readAt ? "bg-transparent" : "bg-brand-500"}`} />
              <div className="min-w-0 flex-1">
                <p className={`text-sm ${n.readAt ? "text-slate-700" : "font-semibold text-slate-900"}`}>{n.title}</p>
                <p className="mt-0.5 text-sm text-slate-600">{n.message}</p>
                <p className="mt-1 text-xs text-slate-400">{timeAgo(n.createdAt)}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                {n.billId !== null && (
                  <Link
                    href="/billing"
                    onClick={() => markRead(n.id)}
                    className="text-sm font-medium text-brand-700 hover:text-brand-800"
                  >
                    Open billing
                  </Link>
                )}
                {!n.readAt && (
                  <button onClick={() => markRead(n.id)} className="text-xs text-slate-500 hover:text-slate-800">
                    Mark as read
                  </button>
                )}
              </div>
            </li>
          ))}
          {items.length === 0 && <li className="px-5 py-10 text-center text-sm text-slate-500">No notifications yet</li>}
        </ul>
      </section>
    </div>
  );
}

/** Edit requests waiting for an admin or developer. Reloads whenever any request changes. */
function PendingRequests({ version }: { version: number }) {
  const [requests, setRequests] = useState<EditRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    editRequestsApi.list("pending").then(
      (r) => {
        if (stale) return;
        setRequests(r);
        setError(null);
      },
      (e) => !stale && setError((e as Error).message),
    );
    return () => {
      stale = true;
    };
  }, [version]);

  return (
    <section className="mt-6 rounded-2xl border border-amber-200 bg-white shadow-sm">
      <header className="border-b border-amber-100 bg-amber-50/60 px-5 py-4">
        <h2 className="font-semibold text-slate-900">
          Bill edit requests waiting for approval{" "}
          {requests && <span className="font-normal text-slate-500">({requests.length})</span>}
        </h2>
        <p className="text-xs text-slate-500">An approval lets that person edit the bill once, within 24 hours.</p>
      </header>
      {error && <p className="m-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <ul className="divide-y divide-slate-100">
        {requests?.map((r) => (
          <RequestRow key={r.id} request={r} onDone={(id) => setRequests((rs) => (rs ?? []).filter((x) => x.id !== id))} />
        ))}
        {requests?.length === 0 && (
          <li className="px-5 py-8 text-center text-sm text-slate-500">No requests waiting</li>
        )}
        {requests === null && !error && <li className="px-5 py-8 text-center text-sm text-slate-400">Loading…</li>}
      </ul>
    </section>
  );
}

function RequestRow({ request: r, onDone }: { request: EditRequest; onDone: (id: number) => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const decide = async (approve: boolean) => {
    setBusy(approve ? "approve" : "reject");
    setError(null);
    try {
      await editRequestsApi.decide(r.id, approve, note);
      onDone(r.id);
    } catch (e) {
      setError((e as Error).message); // e.g. another admin decided first
      setBusy(null);
    }
  };

  return (
    <li className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-start lg:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-slate-900">
          <span className="font-mono">{formatBillNo(r.billId)}</span>
          {r.billCustomer && <span className="font-normal text-slate-600"> · {r.billCustomer}</span>}
          <span className="font-normal text-slate-600"> · {formatPrice(r.billTotal)}</span>
        </p>
        <p className="mt-1 text-sm text-slate-700">
          <span className="text-slate-500">Reason:</span> {r.reason}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Requested by <span className="font-medium text-slate-700">{r.requestedByName}</span> ({r.requestedByLogin}) ·{" "}
          {timeAgo(r.createdAt)}
        </p>
        {error && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      </div>
      <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={500}
          placeholder="Note (optional)"
          aria-label={`Note for ${formatBillNo(r.billId)}`}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-500"
        />
        <div className="flex gap-2">
          <button
            onClick={() => decide(false)}
            disabled={busy !== null}
            className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
          >
            {busy === "reject" ? "Rejecting…" : "Reject"}
          </button>
          <button
            onClick={() => decide(true)}
            disabled={busy !== null}
            className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {busy === "approve" ? "Approving…" : "Approve"}
          </button>
        </div>
      </div>
    </li>
  );
}
