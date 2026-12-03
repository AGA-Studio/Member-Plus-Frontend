import type { MemberStatus, Page, Purchase, Receipt, Tier } from "@/lib/domain";
import { backendCall, backendGet, toPage, type BackendPage } from "./backend";

type BackendReceipt = {
  id: number;
  created_at: string;
  card_status: MemberStatus;
  customer: { id: number; full_name: string; code: string };
  level: { id: number; name: string; finish: Tier };
  concept: string | null;
  amount_cents: number;
  discount_percent: number;
  discount_cents: number;
  cashback_used_cents: number;
  total_cents: number;
  points_earned: number;
  cashback_earned_cents: number;
  points_balance_after: number;
  cashback_balance_after_cents: number;
};

type BackendMovement = {
  id: number;
  created_at: string;
  customer: { id: number; full_name: string; code: string };
  cashier_name: string;
  card_status: MemberStatus;
  concept: string | null;
  amount_cents: number;
  discount_percent: number;
  discount_cents: number;
  cashback_used_cents: number;
  total_cents: number;
  points_delta: number;
  cashback_earned_cents: number;
};

type BackendMovementPage = BackendPage<BackendMovement> & {
  summary: {
    count: number;
    collected_cents: number;
    discount_cents: number;
    cashback_used_cents: number;
    daily?: Array<{
      date: string;
      count: number;
      collected_cents: number;
      discount_cents: number;
      cashback_used_cents: number;
    }>;
    top_customers?: Array<{
      customer_id: number;
      code: string;
      full_name: string;
      count: number;
      collected_cents: number;
    }>;
  };
};

function toReceipt(receipt: BackendReceipt): Receipt {
  return {
    id: String(receipt.id),
    memberCode: receipt.customer.code,
    memberName: receipt.customer.full_name,
    concept: receipt.concept ?? "",
    tier: receipt.level.finish,
    tierName: receipt.level.name,
    createdAt: receipt.created_at,
    cashierName: "",
    cardStatus: receipt.card_status,
    discountPercent: receipt.discount_percent,
    pointsAfter: receipt.points_balance_after,
    cashbackBalanceAfterCents: receipt.cashback_balance_after_cents,
    breakdown: {
      amountCents: receipt.amount_cents,
      discountCents: receipt.discount_cents,
      cashbackAppliedCents: receipt.cashback_used_cents,
      totalCents: receipt.total_cents,
      pointsEarned: receipt.points_earned,
      cashbackEarnedCents: receipt.cashback_earned_cents,
    },
  };
}

function toPurchase(movement: BackendMovement): Purchase {
  return {
    id: String(movement.id),
    memberCode: movement.customer.code,
    memberName: movement.customer.full_name,
    concept: movement.concept ?? "",
    createdAt: movement.created_at,
    cashierName: movement.cashier_name,
    cardStatus: movement.card_status,
    discountPercent: movement.discount_percent,
    breakdown: {
      amountCents: movement.amount_cents,
      discountCents: movement.discount_cents,
      cashbackAppliedCents: movement.cashback_used_cents,
      totalCents: movement.total_cents,
      pointsEarned: movement.points_delta,
      cashbackEarnedCents: movement.cashback_earned_cents,
    },
  };
}

type RegisterPurchaseInput = {
  memberId: number;
  amountCents: number;
  concept: string;
  useCashback: boolean;
  idempotencyKey: string;
};

export type RegisterPurchaseResult =
  | { ok: true; receiptId: string }
  | { ok: false; reason: "memberNotFound" | "invalidAmount" | "conflict" | "unavailable" };

export async function registerPurchase({
  memberId,
  amountCents,
  concept,
  useCashback,
  idempotencyKey,
}: RegisterPurchaseInput): Promise<RegisterPurchaseResult> {
  if (!Number.isFinite(amountCents) || amountCents <= 0) {
    return { ok: false, reason: "invalidAmount" };
  }

  const result = await backendCall<BackendReceipt>("POST", "/checkout/create", {
    body: {
      customer_id: memberId,
      amount_cents: amountCents,
      concept: concept || null,
      use_cashback: useCashback,
    },
    headers: { "Idempotency-Key": idempotencyKey },
  });
  if (result.ok) return { ok: true, receiptId: String(result.data.id) };

  if (result.code === "customer_not_found") return { ok: false, reason: "memberNotFound" };
  if (result.code === "amount_invalid") return { ok: false, reason: "invalidAmount" };
  if (result.code === "idempotency_conflict") return { ok: false, reason: "conflict" };

  return { ok: false, reason: "unavailable" };
}

export async function findReceipt(receiptId: string): Promise<Receipt | null> {
  if (!/^\d+$/.test(receiptId)) return null;

  const result = await backendCall<BackendReceipt>("GET", `/checkout/${receiptId}`);
  if (result.ok) return toReceipt(result.data);
  if (result.status === 404) return null;

  throw new Error(`Receipt lookup failed with status ${result.status}`);
}

export async function listPurchasesByMember(memberId: number, page: number): Promise<Page<Purchase>> {
  const result = await backendGet<BackendMovementPage>("/movement/list", {
    customer_id: memberId,
    page,
    page_size: 6,
  });

  return toPage(result, toPurchase);
}

export type MovementPeriod = "7d" | "30d" | "90d" | "all";

export const movementPeriods: readonly MovementPeriod[] = ["7d", "30d", "90d", "all"];
export const defaultMovementPeriod: MovementPeriod = "30d";

const periodDays: Record<Exclude<MovementPeriod, "all">, number> = { "7d": 7, "30d": 30, "90d": 90 };
const dayInMilliseconds = 24 * 60 * 60 * 1000;

function periodStart(period: MovementPeriod): string | undefined {
  if (period === "all") return undefined;

  return new Date(Date.now() - periodDays[period] * dayInMilliseconds).toISOString();
}

export function periodLength(period: MovementPeriod): number | null {
  return period === "all" ? null : periodDays[period];
}

export type MovementFilters = {
  query?: string;
  period?: MovementPeriod;
  page: number;
  pageSize?: number;
};

export type MovementDay = {
  date: string;
  count: number;
  collectedCents: number;
  discountCents: number;
  cashbackUsedCents: number;
};

export type TopCustomer = {
  customerId: string;
  code: string;
  fullName: string;
  count: number;
  collectedCents: number;
};

export type MovementSummary = {
  count: number;
  collectedCents: number;
  discountCents: number;
  cashbackUsedCents: number;
  /** One entry per UTC day with purchases, over the whole filtered set. */
  daily: MovementDay[];
  /** The five customers who paid the most in the whole filtered set. */
  topCustomers: TopCustomer[];
};

function toSummary(summary: BackendMovementPage["summary"]): MovementSummary {
  return {
    count: summary.count,
    collectedCents: summary.collected_cents,
    discountCents: summary.discount_cents,
    cashbackUsedCents: summary.cashback_used_cents,
    daily: (summary.daily ?? []).map((day) => ({
      date: day.date,
      count: day.count,
      collectedCents: day.collected_cents,
      discountCents: day.discount_cents,
      cashbackUsedCents: day.cashback_used_cents,
    })),
    topCustomers: (summary.top_customers ?? []).map((row) => ({
      customerId: String(row.customer_id),
      code: row.code,
      fullName: row.full_name,
      count: row.count,
      collectedCents: row.collected_cents,
    })),
  };
}

export async function listMovements({ query, period = defaultMovementPeriod, page, pageSize }: MovementFilters): Promise<{
  page: Page<Purchase>;
  summary: MovementSummary;
}> {
  const result = await backendGet<BackendMovementPage>("/movement/list", {
    q: query,
    from: periodStart(period),
    page,
    page_size: pageSize,
  });

  return {
    page: toPage(result, toPurchase),
    summary: toSummary(result.summary),
  };
}

type PreviousWindow = {
  query?: string;
  days: number;
};

export async function summarizePreviousPeriod({ query, days }: PreviousWindow): Promise<MovementSummary> {
  const now = Date.now();
  const result = await backendGet<BackendMovementPage>("/movement/list", {
    q: query,
    from: new Date(now - days * 2 * dayInMilliseconds).toISOString(),
    to: new Date(now - days * dayInMilliseconds).toISOString(),
    page: 1,
    page_size: 1,
  });

  return toSummary(result.summary);
}

export type MovementExport = { ok: true; csv: string } | { ok: false; reason: "planRequired" };

export async function exportMovementsCsv({
  query,
  period = defaultMovementPeriod,
}: Omit<MovementFilters, "page">): Promise<MovementExport> {
  const result = await backendCall<string>("GET", "/movement/export", {
    query: { q: query, from: periodStart(period) },
  });
  if (result.ok) return { ok: true, csv: result.data };
  if (result.code === "plan_required") return { ok: false, reason: "planRequired" };

  throw new Error(`Movement export failed with status ${result.status}`);
}
