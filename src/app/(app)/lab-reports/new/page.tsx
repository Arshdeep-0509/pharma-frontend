"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import LabReportForm from "@/components/LabReportForm";
import LabReportViewer from "@/components/LabReportViewer";
import { LabReport } from "@/lib/labTests";

export default function NewLabReportPage() {
  const router = useRouter();
  const [saved, setSaved] = useState<LabReport | null>(null);

  return (
    <div>
      <Link href="/lab-reports" className="text-sm font-medium text-brand-700 hover:underline">
        ← Lab reports
      </Link>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">Create lab report</h1>
      <p className="mt-1 text-sm text-slate-500">Choose the tests, enter the readings, then print or download the report</p>

      <div className="mt-6">
        <LabReportForm onSaved={setSaved} onCancel={() => router.push("/lab-reports")} />
      </div>

      {saved && <LabReportViewer report={saved} onClose={() => router.push("/lab-reports")} />}
    </div>
  );
}
