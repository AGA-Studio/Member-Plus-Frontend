"use server";

import { revalidatePath } from "next/cache";
import { updateBusinessStatus, type SettableBusinessStatus } from "@/lib/api/platform";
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
