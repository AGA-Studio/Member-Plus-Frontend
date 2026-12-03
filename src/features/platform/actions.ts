"use server";

import { revalidatePath } from "next/cache";
import {
  updateBusinessPlan,
  updateBusinessStatus,
  type SettableBusinessStatus,
} from "@/lib/api/platform";
import { listPublicPlans } from "@/lib/api/plans";
import { parseOptionalMonthlyPrice } from "@/lib/platform-plan";
import { requireActionPermission } from "@/lib/session";

export type BusinessStatusActionResult = "done" | "notFound" | "trialNotAllowed" | "unavailable";

export async function updateBusinessStatusAction(
  id: number,
  status: SettableBusinessStatus,
): Promise<BusinessStatusActionResult> {
  await requireActionPermission("platform");

  const result = await updateBusinessStatus(id, status);
  if (!result.ok) return result.reason;

  revalidatePath("/plataforma", "layout");
  return "done";
}

export type BusinessPlanActionState = {
  status: "idle" | "assigned";
  values: { planId: string; price: string };
  errors: {
    price?: "priceInvalid";
    form?: "planInvalid" | "notFound" | "unavailable";
  };
};

export async function updateBusinessPlanAction(
  id: number,
  _previousState: BusinessPlanActionState,
  formData: FormData,
): Promise<BusinessPlanActionState> {
  await requireActionPermission("platform");

  const values = {
    planId: String(formData.get("planId") ?? ""),
    price: String(formData.get("price") ?? "").trim(),
  };
  const planId = Number(values.planId);
  const price = parseOptionalMonthlyPrice(values.price);

  if (!Number.isInteger(planId) || planId <= 0) {
    return { status: "idle", values, errors: { form: "planInvalid" } };
  }
  if (!price.ok) return { status: "idle", values, errors: { price: "priceInvalid" } };

  let plans;
  try {
    plans = await listPublicPlans();
  } catch {
    return { status: "idle", values, errors: { form: "unavailable" } };
  }
  if (!plans.some((plan) => plan.id === planId)) {
    return { status: "idle", values, errors: { form: "planInvalid" } };
  }

  const result = await updateBusinessPlan(id, { planId, unitPriceCents: price.cents });
  if (!result.ok) return { status: "idle", values, errors: { form: result.reason } };

  revalidatePath("/plataforma", "layout");
  return { status: "assigned", values, errors: {} };
}
