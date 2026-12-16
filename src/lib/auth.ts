export type Role = "developer" | "admin" | "user";

export type User = {
  id: number;
  fullName: string;
  /** Developers sign in with a phone number; admins and users with an email. */
  email: string | null;
  phone: string | null;
  role: Role;
  canCreateAdmins: boolean;
  isActive: boolean;
  createdById: number | null;
  createdByName: string | null;
  createdAt: string;
};

export type LoginInput = { identifier: string; password: string };
export type RegisterInput = { phone: string; fullName: string; password: string };
export type UserCreateInput = {
  email: string;
  fullName: string;
  password: string;
  role: "admin" | "user";
  canCreateAdmins?: boolean;
};
export type UserUpdateInput = { isActive?: boolean; canCreateAdmins?: boolean };

export const roleMeta: Record<Role, { label: string; className: string }> = {
  developer: { label: "Developer", className: "bg-violet-50 text-violet-700 ring-violet-600/20" },
  admin: { label: "Admin", className: "bg-brand-50 text-brand-700 ring-brand-600/20" },
  user: { label: "User", className: "bg-accent-50 text-accent-700 ring-accent-600/20" },
};

/** The sign-in ID shown for an account: phone for developers, email for everyone else. */
export const loginId = (u: User) => u.phone ?? u.email ?? "";

/** Mirrors the backend rules in app/routers/users.py — the server is the real gatekeeper. */
export const canManageUsers = (u: User) => u.role === "developer" || u.role === "admin";

/** Bill deletion is limited to admins and developers (enforced by the API too). */
export const canDeleteBills = (u: User) => u.role === "developer" || u.role === "admin";

/** Deleting medicines from stock is limited to admins and developers (enforced by the API too). */
export const canDeleteMedicines = (u: User) => u.role === "developer" || u.role === "admin";

export function creatableRoles(u: User): ("admin" | "user")[] {
  if (u.role === "developer") return ["admin", "user"];
  if (u.role === "admin") return u.canCreateAdmins ? ["admin", "user"] : ["user"];
  return [];
}
