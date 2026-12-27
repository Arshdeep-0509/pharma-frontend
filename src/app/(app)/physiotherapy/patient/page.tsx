import { Suspense } from "react";
import PhysioPatientView from "@/components/PhysioPatientView";

/** /physiotherapy/patient?id=1 */
export default function PhysioPatientPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
      <PhysioPatientView />
    </Suspense>
  );
}
