"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Field, FormError, PasswordField, primaryButton } from "@/components/FormField";
import { authApi } from "@/lib/api";
import { safeNextPath } from "@/lib/safeNext";

export default function LoginPage() {
  const { user, deactivated, login } = useAuth();
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);

  // Already signed in → straight into the app.
  useEffect(() => {
    if (user) router.replace(safeNextPath());
  }, [user, router]);

  // Fresh install with no accounts → point to the one-time register page.
  useEffect(() => {
    authApi.setupStatus().then((s) => setNeedsSetup(s.needsSetup), () => { });
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login({ identifier, password });
      router.replace(safeNextPath());
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <>
      <h1 className="text-xl font-bold text-slate-900">Sign in</h1>
      <p className="mt-1 text-sm text-slate-500">Welcome back. Enter your account details to continue.</p>

      {deactivated && (
        <div className="mt-5">
          <FormError message="You have been signed out because this account has been deactivated. Please contact your admin." />
        </div>
      )}

      {needsSetup && (
        <div className="mt-5 rounded-lg bg-accent-50 px-3 py-2.5 text-sm text-accent-700 ring-1 ring-inset ring-accent-600/20">
          No accounts exist yet.{" "}
          <Link href="/register" className="font-semibold underline underline-offset-2">
            Create the developer account
          </Link>{" "}
          to get started.
        </div>
      )}

      <form onSubmit={submit} className="mt-6 space-y-4">
        <Field
          label="Email"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          hint="Enter you given Email addresss "
          autoComplete="username"
          inputMode="email"
          autoCapitalize="none"
          autoFocus
          required
        />
        <PasswordField
          label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
        />
        <FormError message={error} />
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Need an account?{" "}
        <Link href="/register" className="font-medium text-brand-700 hover:text-brand-800">
          Register
        </Link>
      </p>
    </>
  );
}
