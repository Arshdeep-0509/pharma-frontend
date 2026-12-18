import { LoginInput, RegisterInput, User, UserCreateInput, UserUpdateInput } from "@/lib/auth";
import { LabReport, LabReportInput } from "@/lib/labTests";
import {
  Bill,
  BillDeleteResult,
  BillInput,
  Medicine,
  MedicineInput,
  Paged,
  StockAction,
  StockHistoryEntry,
} from "@/lib/medicines";

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

/** Sent by the backend (app/security.py) when the signed-in account has been deactivated. */
export const DEACTIVATED_MESSAGE = "This account has been deactivated";

// Set by AuthProvider: called with the reason when the session is missing, expired or the
// account was deactivated, so the app returns to login.
let onUnauthorized: ((message: string) => void) | null = null;
export const setUnauthorizedHandler = (fn: ((message: string) => void) | null) => {
  onUnauthorized = fn;
};

async function request<T>(path: string, init?: RequestInit, background = false): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      credentials: "include", // send the httpOnly session cookie
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
  } catch {
    throw new ApiError(`Cannot reach the API at ${API_URL}. Is the backend running?`, 0);
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      // FastAPI returns { detail: string } or { detail: [{ msg, loc }] } for validation errors
      if (typeof body.detail === "string") message = body.detail;
      else if (Array.isArray(body.detail))
        message = body.detail.map((d: { msg: string }) => d.msg).join(", ");
    } catch {}
    // Background checks only sign out deactivated accounts, never an expired session mid-form.
    if (res.status === 401 && (!background || message === DEACTIVATED_MESSAGE)) onUnauthorized?.(message);
    throw new ApiError(message, res.status);
  }

  return (res.status === 204 ? undefined : await res.json()) as T;
}

export const medicinesApi = {
  list: () => request<Medicine[]>("/api/medicines"),
  create: (input: MedicineInput) =>
    request<Medicine>("/api/medicines", { method: "POST", body: JSON.stringify(input) }),
  update: (id: number, input: MedicineInput) =>
    request<Medicine>(`/api/medicines/${id}`, { method: "PUT", body: JSON.stringify(input) }),
  remove: (id: number) => request<void>(`/api/medicines/${id}`, { method: "DELETE" }),
};

export const billsApi = {
  /** Newest first; q matches bill number, patient name, phone or doctor. */
  list: ({ q, page }: { q: string; page: number }) =>
    request<Paged<Bill>>(`/api/bills?${new URLSearchParams({ q, page: String(page) })}`),
  create: (input: BillInput) =>
    request<Bill>("/api/bills", { method: "POST", body: JSON.stringify(input) }),
  /** Admins and developers only. restock=true returns the sold units to stock. */
  remove: (id: number, restock: boolean) =>
    request<BillDeleteResult>(`/api/bills/${id}?restock=${restock}`, { method: "DELETE" }),
};

/** Admins and developers only. */
export const stockHistoryApi = {
  list: ({ q, action, page }: { q: string; action: StockAction | ""; page: number }) => {
    const params = new URLSearchParams({ q, page: String(page) });
    if (action) params.set("action", action);
    return request<Paged<StockHistoryEntry>>(`/api/stock-history?${params}`);
  },
};

const post = (body: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(body) });

export const labReportsApi = {
  /** Newest first; q matches report number, patient name, phone or doctor. */
  list: ({ q, page }: { q: string; page: number }) =>
    request<Paged<LabReport>>(`/api/lab-reports?${new URLSearchParams({ q, page: String(page) })}`),
  get: (id: number) => request<LabReport>(`/api/lab-reports/${id}`),
  create: (input: LabReportInput) => request<LabReport>("/api/lab-reports", post(input)),
  update: (id: number, input: LabReportInput) =>
    request<LabReport>(`/api/lab-reports/${id}`, { method: "PUT", body: JSON.stringify(input) }),
  /** Admins and developers only. */
  remove: (id: number) => request<void>(`/api/lab-reports/${id}`, { method: "DELETE" }),
};

export const authApi = {
  setupStatus: () => request<{ needsSetup: boolean }>("/api/auth/setup-status"),
  me: (init?: RequestInit, background = false) => request<User>("/api/auth/me", init, background),
  login: (input: LoginInput) => request<User>("/api/auth/login", post(input)),
  register: (input: RegisterInput) => request<User>("/api/auth/register", post(input)),
  logout: () => request<void>("/api/auth/logout", { method: "POST" }),
};

export const usersApi = {
  list: () => request<User[]>("/api/users"),
  create: (input: UserCreateInput) => request<User>("/api/users", post(input)),
  update: (id: number, input: UserUpdateInput) =>
    request<User>(`/api/users/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
};
