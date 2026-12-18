import { Bill } from "@/lib/medicines";

export type EditRequestStatus = "pending" | "approved" | "rejected" | "used" | "expired" | "cancelled";

/** A request to edit a bill; see app/routers/edit_requests.py. */
export type EditRequest = {
  id: number;
  billId: number;
  billCustomer: string | null;
  billTotal: number;
  reason: string;
  status: EditRequestStatus;
  requestedById: number;
  requestedByName: string;
  requestedByLogin: string;
  decidedByName: string | null;
  decisionNote: string | null;
  decidedAt: string | null;
  expiresAt: string | null;
  usedAt: string | null;
  createdAt: string;
};

export type AppNotification = {
  id: number;
  kind: string;
  title: string;
  message: string;
  requestId: number | null;
  billId: number | null;
  readAt: string | null;
  createdAt: string;
};

/** The bill as it was before one edit. */
export type BillRevision = {
  id: number;
  billId: number;
  revision: number;
  totalBefore: number;
  totalAfter: number;
  editedByName: string;
  editedByLogin: string;
  requestId: number | null;
  createdAt: string;
  snapshot: Bill;
};

/** Messages sent over the notifications WebSocket. */
export type SocketMessage =
  | { type: "notification"; notification: AppNotification }
  | { type: "edit_request"; request: EditRequest };

export const timeAgo = (iso: string) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
