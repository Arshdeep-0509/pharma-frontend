import { LoginInput, RegisterInput, User, UserCreateInput, UserUpdateInput } from "@/lib/auth";
import { Bill, BillDeleteResult, BillInput, Medicine, MedicineInput } from "@/lib/medicines";

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

// Set by AuthProvider: called when the session is missing or expired so the app returns to login.
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: (() => void) | null) => {
  onUnauthorized = fn;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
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
    if (res.status === 401) onUnauthorized?.();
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
  list: () => request<Bill[]>("/api/bills"),
  create: (input: BillInput) =>
    request<Bill>("/api/bills", { method: "POST", body: JSON.stringify(input) }),
  /** Admins and developers only. restock=true returns the sold units to stock. */
  remove: (id: number, restock: boolean) =>
    request<BillDeleteResult>(`/api/bills/${id}?restock=${restock}`, { method: "DELETE" }),
};

const post = (body: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(body) });

export const authApi = {
  setupStatus: () => request<{ needsSetup: boolean }>("/api/auth/setup-status"),
  me: () => request<User>("/api/auth/me"),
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
