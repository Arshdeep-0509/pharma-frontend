import Image from "next/image";

/** Centered, branded card used by the login and register pages. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="pointer-events-none absolute inset-0 bg-linear-to-br from-brand-50 via-canvas to-accent-50" />
      <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-brand-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-accent-200/40 blur-3xl" />

      <div className="relative w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <Image
            src="/logo.webp"
            alt="Rapha Medical Services logo"
            width={88}
            height={88}
            className="rounded-full bg-white shadow-lg shadow-brand-900/10 ring-4 ring-white"
            loading="eager"
          />
          <p className="mt-3 text-xl font-extrabold tracking-wide text-brand-800">Dr PRABHU LIFE</p>
          <p className="text-xs font-semibold tracking-wider text-accent-700">MULTISPECIALITY HOSPITAL</p>
          <p className="text-[11px] font-medium tracking-[0.3em] text-slate-400">MANIKONDA</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-8">
          {children}
        </div>
        <p className="mt-6 text-center text-xs text-slate-400">Pharmacy &amp; Inventory</p>
      </div>
    </div>
  );
}
