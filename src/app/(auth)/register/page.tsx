"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Field, FormError, PasswordField, primaryButton } from "@/components/FormField";
import { authApi } from "@/lib/api";

/**
 * One-time setup: the first account becomes the developer. Once any account exists,
 * registration is closed and new accounts are created from the Users page.
 */
export default function RegisterPage() {
  const { user, register } = useAuth();
  const router = useRouter();
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [form, setForm] = useState({ fullName: "", phone: "", password: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  useEffect(() => {
    if (user) router.replace("/");
  }, [user, router]);

  useEffect(() => {
    authApi.setupStatus().then(
      (s) => setNeedsSetup(s.needsSetup),
      (e) => {
        setNeedsSetup(false);
        setError((e as Error).message);
      },
    );
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirm) {
      setError("Passwords don't match");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await register({ fullName: form.fullName, phone: form.phone, password: form.password });
      router.replace("/");
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  if (needsSetup === null) {
    return <div className="h-48 animate-pulse rounded-lg bg-slate-100" />;
  }

  if (!needsSetup) {
    return (
      <div className="text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-6 w-6">
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 118 0v4" strokeLinecap="round" />
          </svg>
        </span>
        <h1 className="mt-4 text-xl font-bold text-slate-900">Registration is by invitation</h1>
        <p className="mt-2 text-sm text-slate-500">
          Accounts are created by an admin or developer. Ask them to set up your account, then sign in with the
          email and password they give you.
        </p>
        <FormError message={error} />
        <Link href="/login" className={`${primaryButton} mt-6`}>
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <>
      <span className="inline-flex rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-medium text-violet-700 ring-1 ring-inset ring-violet-600/20">
        First-time setup
      </span>
      <h1 className="mt-3 text-xl font-bold text-slate-900">Create the developer account</h1>
      <p className="mt-1 text-sm text-slate-500">
        This first account has full control: it can create admins and users and decide which admins may create other
        admins.
      </p>

      <form onSubmit={submit} className="mt-6 space-y-4">
        <Field label="Full name" value={form.fullName} onChange={set("fullName")} autoComplete="name" required />
        <Field
          label="Mobile number"
          type="tel"
          value={form.phone}
          onChange={set("phone")}
          autoComplete="tel"
          inputMode="tel"
          hint="10-digit mobile number. The developer signs in with this number."
          maxLength={16}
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
        <PasswordField
          label="Confirm password"
          value={form.confirm}
          onChange={set("confirm")}
          autoComplete="new-password"
          required
        />
        <FormError message={error} />
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Creating account…" : "Create account"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-brand-700 hover:text-brand-800">
          Sign in
        </Link>
      </p>
    </>
  );
}
