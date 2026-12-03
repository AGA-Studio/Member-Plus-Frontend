import type { Plan, PlanState, PlanSummary, PlanUsageItem } from "./domain";

const nearLimitRatio = 0.8;

export type UsageLevel = "ok" | "near" | "reached";

export function usageLevel({ used, limit }: PlanUsageItem): UsageLevel {
  if (limit === null) return "ok";
  if (used >= limit) return "reached";

  return used >= limit * nearLimitRatio ? "near" : "ok";
}

export function usagePercent({ used, limit }: PlanUsageItem): number {
  if (limit === null) return 0;
  if (limit <= 0) return 100;

  return Math.min(100, (used / limit) * 100);
}

export function monthlyPriceCents({ plan, trialEndsAt, unitPriceCents }: PlanSummary): number {
  if (trialEndsAt !== null) return plan.priceCents;

  return unitPriceCents ?? plan.priceCents;
}

export function isTrialRunning(trialEndsAt: string | null, now: Date): boolean {
  return trialEndsAt !== null && new Date(trialEndsAt).getTime() > now.getTime();
}

export type PlanChangeWarning =
  | { kind: "trialEnds" | "imagesLost" | "exportsLost" | "brandingLost" | "historyShorter" }
  | { kind: "customersOver" | "usersOver"; used: number; limit: number };

export function planChangeWarnings({ plan, trialActive, usage }: PlanSummary, target: Plan): PlanChangeWarning[] {
  const warnings: PlanChangeWarning[] = [];
  const { customers, users } = usage;

  if (trialActive) warnings.push({ kind: "trialEnds" });
  if (target.maxCustomers !== null && customers.used > target.maxCustomers) {
    warnings.push({ kind: "customersOver", used: customers.used, limit: target.maxCustomers });
  }
  if (target.maxUsers !== null && users.used > target.maxUsers) {
    warnings.push({ kind: "usersOver", used: users.used, limit: target.maxUsers });
  }
  if (plan.imagesEnabled && !target.imagesEnabled) warnings.push({ kind: "imagesLost" });
  if (plan.exportsEnabled && !target.exportsEnabled) warnings.push({ kind: "exportsLost" });
  if (plan.brandingEnabled && !target.brandingEnabled) warnings.push({ kind: "brandingLost" });
  if (target.historyDays !== null && (plan.historyDays === null || target.historyDays < plan.historyDays)) {
    warnings.push({ kind: "historyShorter" });
  }

  return warnings;
}

const translatedPlanKeys = ["free", "counter", "business", "chain"] as const;

export type TranslatedPlanKey = (typeof translatedPlanKeys)[number];

export function localizedPlanName(
  { key, name }: { key: string; name: string },
  translate: (key: TranslatedPlanKey) => string,
): string {
  const translatedKey = translatedPlanKeys.find((candidate) => candidate === key);

  return translatedKey ? translate(translatedKey) : name;
}

export type PlanLock = "images" | "exports" | "branding" | "ai" | "customers" | "users";

export type PlanUpgrade = { key: string; name: string };

export type PlanAccess = {
  locks: Partial<Record<PlanLock, { upgrade: PlanUpgrade | null }>>;
  historyDays: number | null;
};

const planFeatures = ["images", "exports", "branding", "ai"] as const;
const planCapacities = ["customers", "users"] as const;

export function planStateOf({ plan, usage }: PlanSummary): PlanState {
  return {
    features: {
      images: plan.imagesEnabled,
      exports: plan.exportsEnabled,
      // `!== false`: si el API aún no manda el campo, no se bloquea a nadie.
      branding: plan.brandingEnabled !== false,
      ai: plan.aiEnabled,
    },
    usage,
    historyDays: plan.historyDays,
  };
}

function includes(plan: Plan, lock: PlanLock, used: number): boolean {
  if (lock === "images") return plan.imagesEnabled;
  if (lock === "exports") return plan.exportsEnabled;
  if (lock === "branding") return plan.brandingEnabled !== false;
  if (lock === "ai") return plan.aiEnabled;
  const limit = lock === "customers" ? plan.maxCustomers : plan.maxUsers;

  return limit === null || limit > used;
}

export function planAccess({ features, usage, historyDays }: PlanState, plans: readonly Plan[]): PlanAccess {
  const locks: PlanAccess["locks"] = {};
  const cheapestFirst = [...plans].sort((first, second) => first.priceCents - second.priceCents);

  function lock(kind: PlanLock, used = 0) {
    const plan = cheapestFirst.find((candidate) => includes(candidate, kind, used));
    locks[kind] = { upgrade: plan ? { key: plan.key, name: plan.name } : null };
  }

  for (const feature of planFeatures) {
    if (!features[feature]) lock(feature);
  }
  for (const capacity of planCapacities) {
    const item = usage?.[capacity];
    if (item && usageLevel(item) === "reached") lock(capacity, item.used);
  }

  return { locks, historyDays };
}

/**
 * El color guardado solo se pinta si el plan incluye marca. El plan Gratis usa el
 * azul de Member+; el color no se borra y reaparece al volver a un plan de pago.
 * Sin plan (o si `/auth/me` no lo trajo) no se bloquea: el API sigue siendo la puerta.
 */
export function brandingAllowed(plan: PlanState | null | undefined): boolean {
  return plan?.features.branding !== false;
}
