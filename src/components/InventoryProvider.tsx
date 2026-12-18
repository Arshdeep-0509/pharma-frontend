"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useCurrentUser } from "@/components/AuthProvider";
import { billsApi, medicinesApi } from "@/lib/api";
import { can } from "@/lib/auth";
import { Bill, BillDeleteResult, BillInput, Medicine, MedicineInput } from "@/lib/medicines";

type InventoryContextValue = {
  medicines: Medicine[];
  addMedicine: (input: MedicineInput) => Promise<void>;
  updateMedicine: (id: number, input: MedicineInput) => Promise<void>;
  deleteMedicine: (id: number) => Promise<void>;
  /** Saves the bill; the backend deducts the sold quantities from stock. */
  createBill: (input: BillInput) => Promise<Bill>;
  /** Saves changes to a bill; the backend moves stock by the difference. */
  updateBill: (id: number, input: BillInput) => Promise<Bill>;
  /** Deletes a bill; with restock the backend puts the sold quantities back into stock. */
  deleteBill: (id: number, restock: boolean) => Promise<BillDeleteResult>;
};

const InventoryContext = createContext<InventoryContextValue | null>(null);

export function InventoryProvider({ children }: { children: React.ReactNode }) {
  const me = useCurrentUser();
  // Stock and billing use the medicine list; without either it is never loaded.
  const needsMedicines = can(me, "stock") || can(me, "billing");
  const [medicines, setMedicines] = useState<Medicine[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setMedicines(await medicinesApi.list());
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    if (!needsMedicines) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch from the API
    load();
  }, [load, needsMedicines]);

  // Stable identity so consumers only re-render when the inventory actually changes.
  const value = useMemo<InventoryContextValue>(
    () => ({
      medicines: medicines ?? [],
      addMedicine: async (input) => {
        const created = await medicinesApi.create(input);
        setMedicines((prev) => [created, ...(prev ?? [])]);
      },
      updateMedicine: async (id, input) => {
        const updated = await medicinesApi.update(id, input);
        setMedicines((prev) => (prev ?? []).map((m) => (m.id === id ? updated : m)));
      },
      deleteMedicine: async (id) => {
        await medicinesApi.remove(id);
        setMedicines((prev) => (prev ?? []).filter((m) => m.id !== id));
      },
      createBill: async (input) => {
        const bill = await billsApi.create(input);
        // Re-fetch rather than subtract locally so other counters' sales are reflected too.
        setMedicines(await medicinesApi.list());
        return bill;
      },
      updateBill: async (id, input) => {
        const bill = await billsApi.update(id, input);
        setMedicines(await medicinesApi.list());
        return bill;
      },
      deleteBill: async (id, restock) => {
        const result = await billsApi.remove(id, restock);
        if (restock) setMedicines(await medicinesApi.list());
        return result;
      },
    }),
    [medicines],
  );

  if (!needsMedicines) {
    return <InventoryContext.Provider value={value}>{children}</InventoryContext.Provider>;
  }

  if (error && medicines === null) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6">
        <h2 className="font-semibold text-red-800">Couldn&apos;t load inventory</h2>
        <p className="mt-1 text-sm text-red-700">{error}</p>
        <button
          onClick={load}
          className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
        >
          Retry
        </button>
      </div>
    );
  }

  // Pages depend on today's date, so they render client-side once data has loaded.
  if (medicines === null) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-8 w-56 rounded bg-slate-200" />
        <div className="h-64 rounded-xl bg-slate-200" />
      </div>
    );
  }


  return <InventoryContext.Provider value={value}>{children}</InventoryContext.Provider>;
}

export function useInventory() {
  const ctx = useContext(InventoryContext);
  if (!ctx) throw new Error("useInventory must be used within InventoryProvider");
  return ctx;
}
