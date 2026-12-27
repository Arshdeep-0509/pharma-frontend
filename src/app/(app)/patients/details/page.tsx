import { Suspense } from "react";
import PatientDetailsView from "@/components/PatientDetailsView";

/** /patients/details?id=1 */
export default function PatientDetailsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
      <PatientDetailsView />
    </Suspense>
  );
}
