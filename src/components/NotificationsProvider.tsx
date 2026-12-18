"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useCurrentUser } from "@/components/AuthProvider";
import { notificationsApi, notificationsSocketUrl } from "@/lib/api";
import { AppNotification, SocketMessage } from "@/lib/notifications";

export const BELL =
  "M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 00-4-5.7V5a2 2 0 10-4 0v.3A6 6 0 006 11v3.2a2 2 0 01-.6 1.4L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9";

/** Same look as Sidebar's Icon; not imported from there because Sidebar imports this file. */
function Svg({ d, className }: { d: string; className: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      <path d={d} />
    </svg>
  );
}

const PING_MS = 25_000; // keeps the connection alive through proxies
const MAX_RETRY_MS = 30_000;
const TOAST_MS = 7_000;

type NotificationsContextValue = {
  items: AppNotification[];
  unread: number;
  /** False while the live connection is down (it reconnects by itself). */
  connected: boolean;
  /** Goes up whenever an edit request changes, so pages showing requests reload them. */
  requestsVersion: number;
  markRead: (id: number) => void;
  markAllRead: () => void;
};

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

/**
 * Keeps one WebSocket open per tab while signed in. Notifications are saved on the server
 * before they are sent, so on every (re)connect the list is reloaded and nothing is missed.
 */
export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const me = useCurrentUser();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [connected, setConnected] = useState(false);
  const [requestsVersion, setRequestsVersion] = useState(0);
  const [toasts, setToasts] = useState<AppNotification[]>([]);

  const reload = useCallback(() => {
    notificationsApi.list().then(
      (r) => {
        setItems(r.items);
        setUnread(r.unread);
      },
      () => {},
    );
  }, []);

  useEffect(() => {
    let socket: WebSocket | null = null;
    let stopped = false;
    let attempt = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let pingTimer: ReturnType<typeof setInterval> | undefined;

    const open = () => {
      socket = new WebSocket(notificationsSocketUrl());
      socket.onopen = () => {
        attempt = 0;
        setConnected(true);
        reload(); // catch up on anything sent while disconnected
        setRequestsVersion((v) => v + 1);
        pingTimer = setInterval(() => socket?.readyState === WebSocket.OPEN && socket.send("ping"), PING_MS);
      };
      socket.onmessage = (event) => {
        if (event.data === "pong") return;
        let msg: SocketMessage;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }
        if (msg.type === "notification") {
          const n = msg.notification;
          setItems((prev) => (prev.some((x) => x.id === n.id) ? prev : [n, ...prev].slice(0, 50)));
          setUnread((u) => u + 1);
          setToasts((t) => [...t.filter((x) => x.id !== n.id), n].slice(-3));
        } else if (msg.type === "edit_request") {
          setRequestsVersion((v) => v + 1);
        }
      };
      socket.onclose = () => {
        setConnected(false);
        clearInterval(pingTimer);
        if (stopped) return;
        // Try again after 1 s, 2 s, 4 s … up to 30 s.
        retryTimer = setTimeout(open, Math.min(MAX_RETRY_MS, 1000 * 2 ** attempt++));
      };
    };

    open();
    return () => {
      stopped = true;
      clearTimeout(retryTimer);
      clearInterval(pingTimer);
      socket?.close();
    };
  }, [me.id, reload]);

  const markRead = useCallback((id: number) => {
    let wasUnread = false;
    setItems((prev) =>
      prev.map((n) => {
        if (n.id !== id || n.readAt) return n;
        wasUnread = true;
        return { ...n, readAt: new Date().toISOString() };
      }),
    );
    if (wasUnread) setUnread((u) => Math.max(0, u - 1));
    notificationsApi.read(id).catch(() => {});
  }, []);

  const markAllRead = useCallback(() => {
    const now = new Date().toISOString();
    setItems((prev) => prev.map((n) => (n.readAt ? n : { ...n, readAt: now })));
    setUnread(0);
    notificationsApi.readAll().catch(() => {});
  }, []);

  const value = useMemo(
    () => ({ items, unread, connected, requestsVersion, markRead, markAllRead }),
    [items, unread, connected, requestsVersion, markRead, markAllRead],
  );

  return (
    <NotificationsContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-80 flex-col gap-2 print:hidden" aria-live="polite">
        {toasts.map((t) => (
          <Toast key={t.id} note={t} onClose={() => setToasts((all) => all.filter((x) => x.id !== t.id))} />
        ))}
      </div>
    </NotificationsContext.Provider>
  );
}

function Toast({ note, onClose }: { note: AppNotification; onClose: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onClose, TOAST_MS);
    return () => clearTimeout(timer);
  }, [onClose]);
  return (
    <div className="pointer-events-auto flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
        <Svg d={BELL} className="h-4 w-4" />
      </span>
      <Link href="/notifications" onClick={onClose} className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900">{note.title}</p>
        <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{note.message}</p>
      </Link>
      <button onClick={onClose} aria-label="Dismiss" className="rounded p-0.5 text-slate-400 hover:text-slate-700">
        <Svg d="M6 6l12 12M18 6L6 18" className="h-4 w-4" />
      </button>
    </div>
  );
}


export function useNotifications() {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error("useNotifications must be used within NotificationsProvider");
  return ctx;
}
