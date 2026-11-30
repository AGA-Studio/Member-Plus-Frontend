"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { PlanAccess, PlanLock } from "@/lib/plan";

type PlanAccessValue = { access: PlanAccess | null; canManagePlan: boolean };

const PlanAccessContext = createContext<PlanAccessValue>({ access: null, canManagePlan: false });

export function PlanAccessProvider({ access, canManagePlan, children }: PlanAccessValue & { children: ReactNode }) {
  const value = useMemo(() => ({ access, canManagePlan }), [access, canManagePlan]);

  return <PlanAccessContext.Provider value={value}>{children}</PlanAccessContext.Provider>;
}

export function useCanManagePlan(): boolean {
  return useContext(PlanAccessContext).canManagePlan;
}

export function usePlanLock(kind: PlanLock) {
  return useContext(PlanAccessContext).access?.locks[kind] ?? null;
}

export function usePlanHistoryDays(): number | null {
  return useContext(PlanAccessContext).access?.historyDays ?? null;
}
