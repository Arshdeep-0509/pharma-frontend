"use client";

import { useEffect, useMemo, useState } from "react";
import { useCurrentUser } from "@/components/AuthProvider";
import { Field, FormError, PasswordField, inputClass, primaryButton } from "@/components/FormField";
import InfoTip from "@/components/InfoTip";
import { Icon } from "@/components/Sidebar";
import { usersApi } from "@/lib/api";
import {
  ACCESS_FIELDS,
  Access,
  ROLE_DEFAULTS,
  Role,
  STAFF_ROLES,
  StaffRole,
  User,
  UserUpdateInput,
  canManageUsers,
  creatableRoles,
  loginId,
  roleLabel,
  roleMeta,
} from "@/lib/auth";
import { useDebouncedValue } from "@/lib/useDebouncedValue";

const isStaff = (role: Role): role is StaffRole => (STAFF_ROLES as Role[]).includes(role);

function RoleBadge({ role }: { role: Role }) {
  const { label, className } = roleMeta[role] ?? { label: role, className: "bg-slate-100 text-slate-700 ring-slate-500/20" };
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${className}`}>
      {label}
    </span>
  );
}

function Switch({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
        checked ? "bg-brand-600" : "bg-slate-300"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-4.5" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

const scopeText: Partial<Record<Role, string>> = {
  developer: "As developer you see every account and can create admins, staff nurses and physiotherapists.",
  admin: "You see the accounts you created, plus any accounts created by admins you created.",
};

const ACCESS_HELP =
  "Which pages a staff nurse or physiotherapist can open. A new role starts with its defaults: staff nurses have everything except Physiotherapy, physiotherapists only Physiotherapy. Admins and developers always have every page.";

/** Stock / Billing / Lab Reports / Physiotherapy switches for one account. */
function AccessSwitches({
  value,
  onChange,
  disabled,
  name,
}: {
  value: Access;
  onChange: (patch: Partial<Access>) => void;
  disabled?: boolean;
  name: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {ACCESS_FIELDS.map(({ key, label }) => (
        <div key={key} className="flex items-center gap-2">
          <Switch
            checked={value[key]}
            disabled={disabled}
            onChange={(v) => onChange({ [key]: v })}
            label={`${label} access for ${name}`}
          />
          <span className={`text-xs ${value[key] ? "font-medium text-slate-700" : "text-slate-400"}`}>{label}</span>
        </div>
      ))}
    </div>
  );
}

export default function UsersPage() {
  const me = useCurrentUser();
  const [users, setUsers] = useState<User[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query);
  const [busyId, setBusyId] = useState<number | null>(null);

  const allowed = canManageUsers(me);
  const roles = creatableRoles(me);

  useEffect(() => {
    if (!allowed) return;
    usersApi.list().then(setUsers, (e) => setError((e as Error).message));
  }, [allowed]);

  const rows = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return (users ?? []).filter(
      (u) =>
        !q ||
        u.fullName.toLowerCase().includes(q) ||
        loginId(u).toLowerCase().includes(q) ||
        roleLabel(u.role).toLowerCase().includes(q),
    );
  }, [users, debouncedQuery]);

  const counts = useMemo(() => {
    const c = { admin: 0, staff_nurse: 0, physiotherapist: 0, inactive: 0 };
    for (const u of users ?? []) {
      if (u.role === "admin" || isStaff(u.role)) c[u.role]++;
      if (!u.isActive) c.inactive++;
    }
    return c;
  }, [users]);

  const update = async (u: User, patch: UserUpdateInput) => {
    setBusyId(u.id);
    setError(null);
    try {
      const updated = await usersApi.update(u.id, patch);
      setUsers((list) => (list ?? []).map((x) => (x.id === u.id ? updated : x)));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  if (!allowed) {
    return (
      <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">No access</h1>
        <p className="mt-1 text-sm text-slate-500">Only admins and developers can manage accounts.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Users</h1>
          <p className="mt-1 text-sm text-slate-500">{scopeText[me.role]}</p>
        </div>
        {roles.length > 0 && (
          <button
            onClick={() => setCreating(true)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-linear-to-b from-brand-500 to-brand-600 px-4 py-2.5 text-sm font-medium text-white shadow-md shadow-brand-600/25 hover:from-brand-600 hover:to-brand-700"
          >
            <Icon d="M12 5v14M5 12h14" className="h-4 w-4" />
            Add account
          </button>
        )}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Admins", value: counts.admin, chip: "bg-brand-50 text-brand-600" },
          { label: "Staff Nurses", value: counts.staff_nurse, chip: "bg-accent-50 text-accent-600" },
          { label: "Physiotherapists", value: counts.physiotherapist, chip: "bg-amber-50 text-amber-700" },
          { label: "Deactivated", value: counts.inactive, chip: "bg-slate-100 text-slate-600" },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl text-lg font-bold ${s.chip}`}>
              {users ? s.value : "–"}
            </span>
            <p className="text-sm text-slate-600">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="relative mt-6">
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">
          <Icon d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" className="h-4 w-4" />
        </span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, email or role"
          className={`${inputClass} pl-9`}
        />
      </div>

      {error && (
        <div className="mt-4">
          <FormError message={error} />
        </div>
      )}

      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Created by</th>
                <th className="px-4 py-3 font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    Can create admins
                    <InfoTip
                      label="Can create admins"
                      text="Only a developer can switch this on for an admin. When on, that admin can create other admins and sees the accounts those admins create."
                    />
                  </span>
                </th>
                <th className="px-4 py-3 font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    Page access
                    <InfoTip label="Page access" text={ACCESS_HELP} />
                  </span>
                </th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users === null && !error && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    Loading accounts…
                  </td>
                </tr>
              )}
              {rows.map((u) => (
                <tr key={u.id} className={u.isActive ? "hover:bg-slate-50" : "bg-slate-50/60 text-slate-400"}>
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700">
                        {u.fullName.slice(0, 1).toUpperCase()}
                      </span>
                      <div>
                        <p className={`font-medium ${u.isActive ? "text-slate-900" : ""}`}>{u.fullName}</p>
                        <p className="text-xs text-slate-500">{loginId(u)}</p>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {isStaff(u.role) ? (
                      <select
                        value={u.role}
                        disabled={busyId === u.id}
                        onChange={(e) => update(u, { role: e.target.value as StaffRole })}
                        aria-label={`Role of ${u.fullName}`}
                        title="Changing the role resets page access to that role's defaults"
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 outline-none focus:ring-2 focus:ring-brand-500 disabled:opacity-50"
                      >
                        {STAFF_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {roleMeta[r].label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <RoleBadge role={u.role} />
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                    {u.createdById === me.id ? "You" : (u.createdByName ?? "—")}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {u.role !== "admin" ? (
                      <span className="text-slate-300">—</span>
                    ) : me.role === "developer" ? (
                      <Switch
                        checked={u.canCreateAdmins}
                        disabled={busyId === u.id}
                        onChange={(v) => update(u, { canCreateAdmins: v })}
                        label={`Allow ${u.fullName} to create admins`}
                      />
                    ) : (
                      <span className="text-slate-600">{u.canCreateAdmins ? "Yes" : "No"}</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {isStaff(u.role) ? (
                      <AccessSwitches
                        value={u}
                        disabled={busyId === u.id}
                        onChange={(patch) => update(u, patch)}
                        name={u.fullName}
                      />
                    ) : (
                      <span className="text-xs text-slate-500">All pages</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Switch
                        checked={u.isActive}
                        disabled={busyId === u.id}
                        onChange={(v) => update(u, { isActive: v })}
                        label={`${u.isActive ? "Deactivate" : "Activate"} ${u.fullName}`}
                      />
                      <span className={`text-xs font-medium ${u.isActive ? "text-emerald-700" : "text-slate-500"}`}>
                        {u.isActive ? "Active" : "Deactivated"}
                      </span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                    {new Date(u.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                  </td>
                </tr>
              ))}
              {users !== null && rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    {users.length === 0 ? "No accounts yet. Click “Add account” to create one." : "No accounts match your search."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {creating && (
        <CreateUserModal
          me={me}
          roles={roles}
          onClose={() => setCreating(false)}
          onCreated={(u) => {
            setUsers((list) => [...(list ?? []), u]);
            setCreating(false);
          }}
        />
      )}
    </div>
  );
}

function CreateUserModal({
  me,
  roles,
  onClose,
  onCreated,
}: {
  me: User;
  roles: ("admin" | StaffRole)[];
  onClose: () => void;
  onCreated: (u: User) => void;
}) {
  const [form, setForm] = useState({ fullName: "", email: "", password: "" });
  const [role, setRoleState] = useState<"admin" | StaffRole>(roles.includes("staff_nurse") ? "staff_nurse" : roles[0]);
  const [access, setAccess] = useState<Access>(ROLE_DEFAULTS.staff_nurse);
  // Picking a role starts its page access from that role's defaults.
  const setRole = (r: "admin" | StaffRole) => {
    setRoleState(r);
    if (r !== "admin") setAccess(ROLE_DEFAULTS[r]);
  };
  const [canCreateAdmins, setCanCreateAdmins] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onCreated(
        await usersApi.create({
          ...form,
          role,
          canCreateAdmins: me.role === "developer" && role === "admin" ? canCreateAdmins : false,
          ...(role === "admin" ? {} : access),
        }),
      );
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={onClose} />
      <form
        onSubmit={submit}
        className="relative max-h-full w-full max-w-md space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
      >
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Add account</h2>
          <p className="mt-1 text-sm text-slate-500">
            Share the email and password with the person. They sign in with their email straight away.
          </p>
        </div>

        <div>
          <p className="mb-1.5 text-sm font-medium text-slate-700">Role</p>
          <div className={`grid gap-2 ${roles.length > 2 ? "grid-cols-3" : "grid-cols-2"}`}>
            {roles.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                aria-pressed={role === r}
                className={`rounded-lg border px-3 py-2.5 text-left text-sm transition-colors ${
                  role === r
                    ? "border-brand-500 bg-brand-50 ring-2 ring-brand-500/20"
                    : "border-slate-300 hover:bg-slate-50"
                }`}
              >
                <span className="block font-medium text-slate-900">{roleMeta[r].label}</span>
                <span className="block text-xs text-slate-500">
                  {r === "admin"
                    ? "All pages and manages users"
                    : r === "staff_nurse"
                      ? "Stock, billing and lab reports"
                      : "No pages yet, unless you allow them"}
                </span>
              </button>
            ))}
          </div>
        </div>

        {role !== "admin" && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="mb-2 text-sm font-medium text-slate-700">Page access</p>
            <AccessSwitches
              value={access}
              onChange={(patch) => setAccess((a) => ({ ...a, ...patch }))}
              name="this account"
            />
            <p className="mt-2 text-xs text-slate-500">You can change this later from the Users list.</p>
          </div>
        )}

        <Field label="Full name" value={form.fullName} onChange={set("fullName")} required autoFocus />
        <Field
          label="Email"
          type="email"
          value={form.email}
          onChange={set("email")}
          autoCapitalize="none"
          autoComplete="off"
          hint="They will sign in with this email"
          maxLength={254}
          required
        />
        <PasswordField
          label="Password"
          value={form.password}
          onChange={set("password")}
          autoComplete="new-password"
          hint="At least 8 characters"
          minLength={8}
          maxLength={128}
          required
        />

        {me.role === "developer" && role === "admin" && (
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <input
              type="checkbox"
              checked={canCreateAdmins}
              onChange={(e) => setCanCreateAdmins(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-brand-600"
            />
            <span>
              <span className="block text-sm font-medium text-slate-900">Allow this admin to create admins</span>
              <span className="block text-xs text-slate-500">You can change this later from the Users list.</span>
            </span>
          </label>
        )}

        <FormError message={error} />
        <div className="flex gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button type="submit" disabled={busy} className={`${primaryButton} flex-1`}>
            {busy ? "Creating…" : "Create account"}
          </button>
        </div>
      </form>
    </div>
  );
}
