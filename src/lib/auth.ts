export type Role = "developer" | "admin" | "staff_nurse" | "physiotherapist";
/** Roles whose page access is set per person with the switches; admins and developers see everything. */
export type StaffRole = "staff_nurse" | "physiotherapist";
export const STAFF_ROLES: StaffRole[] = ["staff_nurse", "physiotherapist"];
export type Permission = "stock" | "billing" | "lab" | "physio";

/** Page access switches, as stored on the account. */
export type Access = { canStock: boolean; canBilling: boolean; canLab: boolean; canPhysio: boolean };
export const ACCESS_FIELDS: { key: keyof Access; label: string }[] = [
  { key: "canStock", label: "Stock" },
  { key: "canBilling", label: "Billing" },
  { key: "canLab", label: "Lab Reports" },
  { key: "canPhysio", label: "Physiotherapy" },
];
/** What a new account of each staff role starts with (mirrors ROLE_DEFAULTS in the backend). */
export const ROLE_DEFAULTS: Record<StaffRole, Access> = {
  staff_nurse: { canStock: true, canBilling: true, canLab: true, canPhysio: false },
  physiotherapist: { canStock: false, canBilling: false, canLab: false, canPhysio: true },
};

export type User = Access & {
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
  role: "admin" | StaffRole;
  canCreateAdmins?: boolean;
} & Partial<Access>;
export type UserUpdateInput = {
  isActive?: boolean;
  canCreateAdmins?: boolean;
  /** Staff accounts only; resets the switches to the new role's defaults. */
  role?: StaffRole;
} & Partial<Access>;

export const roleMeta: Record<Role, { label: string; className: string }> = {
  developer: { label: "Developer", className: "bg-violet-50 text-violet-700 ring-violet-600/20" },
  admin: { label: "Admin", className: "bg-brand-50 text-brand-700 ring-brand-600/20" },
  staff_nurse: { label: "Staff Nurse", className: "bg-accent-50 text-accent-700 ring-accent-600/20" },
  physiotherapist: { label: "Physiotherapist", className: "bg-amber-50 text-amber-700 ring-amber-600/20" },
};

/** Never throws on a role this version doesn't know (e.g. during a deploy). */
export const roleLabel = (role: string) => roleMeta[role as Role]?.label ?? role;

/** Page access. Mirrors has_permission in the backend, which is the real gatekeeper. */
export function can(u: User, permission: Permission): boolean {
  if (u.role === "developer" || u.role === "admin") return true;
  if (permission === "stock") return u.canStock;
  if (permission === "billing") return u.canBilling;
  if (permission === "physio") return u.canPhysio;
  return u.canLab;
}

/** The sign-in ID shown for an account: phone for developers, email for everyone else. */
export const loginId = (u: User) => u.phone ?? u.email ?? "";

/** Mirrors the backend rules in app/routers/users.py — the server is the real gatekeeper. */
export const canManageUsers = (u: User) => u.role === "developer" || u.role === "admin";

/** Bill deletion is limited to admins and developers (enforced by the API too). */
export const canDeleteBills = (u: User) => u.role === "developer" || u.role === "admin";

/** Editing or deleting physiotherapy patients and slots is limited to admins and developers (enforced by the API too). */
export const canManagePhysio = (u: User) => u.role === "developer" || u.role === "admin";

/** Deleting medicines from stock is limited to admins and developers (enforced by the API too). */
export const canDeleteMedicines = (u: User) => u.role === "developer" || u.role === "admin";

export function creatableRoles(u: User): ("admin" | StaffRole)[] {
  if (u.role === "developer") return ["admin", ...STAFF_ROLES];
  if (u.role === "admin") return u.canCreateAdmins ? ["admin", ...STAFF_ROLES] : STAFF_ROLES;
  return [];
}
