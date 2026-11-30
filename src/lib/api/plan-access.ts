import { unstable_rethrow } from "next/navigation";
import type { SessionUser } from "@/lib/domain";
import { can } from "@/lib/permissions";
import { planAccess, planStateOf, type PlanAccess } from "@/lib/plan";
import { getPlanSummary, listPublicPlans } from "./plans";

export async function getPlanAccess(user: SessionUser): Promise<PlanAccess | null> {
  if (!can(user, "business.manage")) return user.plan ? planAccess(user.plan, []) : null;

  try {
    const [summary, plans] = await Promise.all([getPlanSummary(), listPublicPlans()]);

    return planAccess(planStateOf(summary), plans);
  } catch (error) {
    unstable_rethrow(error);

    return null;
  }
}
