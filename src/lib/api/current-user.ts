import { backendUrl } from "./backend";
import type { PlanState, SessionUser } from "@/lib/domain";
import { toPermissions } from "@/lib/permissions";
import { userRoleOf, type BackendRole } from "@/lib/roles";
import { sessionCookieName } from "@/lib/session-cookie";


type BackendUser = {
  id: number;
  business_id: number | null;
  name: string;
  email: string;
  role: BackendRole;
  is_active: boolean;
  photo_url?: string | null;
  permissions?: unknown;
  plan?: {
    images_enabled: boolean;
    exports_enabled: boolean;
    branding_enabled: boolean;
    ai_enabled: boolean;
    history_days: number | null;
    usage?: PlanState["usage"];
  } | null;
  business: {
    id: number;
    name: string;
    logo_url: string | null;
    status: string;
    validity_months?: number;
    primary_color?: string | null;
    primary_foreground?: string | null;
  } | null;
};

const fallbackBusinessName = "Member+";

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function toPlanState(plan: BackendUser["plan"]): PlanState | null {
  if (!plan) return null;

  return {
    features: {
      images: plan.images_enabled,
      exports: plan.exports_enabled,
      branding: plan.branding_enabled,
      ai: plan.ai_enabled,
    },
    usage: plan.usage ?? null,
    historyDays: plan.history_days,
  };
}

export type SessionLookup =
  | { status: "ok"; user: SessionUser }
  | { status: "unauthorized" }
  | { status: "unavailable" };

export async function fetchSessionUser(accessToken: string): Promise<SessionLookup> {
  let response: Response;

  try {
    response = await fetch(backendUrl("/api/v1/auth/me"), {
      headers: { Cookie: `${sessionCookieName}=${accessToken}` },
      cache: "no-store",
    });
  } catch {
    return { status: "unavailable" };
  }

  if (response.status === 401 || response.status === 403) return { status: "unauthorized" };
  if (!response.ok) return { status: "unavailable" };

  const user = (await response.json()) as BackendUser;
  const businessName = user.business?.name ?? fallbackBusinessName;

  return {
    status: "ok",
    user: {
      id: user.id,
      role: userRoleOf[user.role],
      fullName: user.name,
      email: user.email,
      businessId: user.business_id,
      businessName,
      businessInitials: getInitials(businessName),
      businessLogoUrl: user.business?.logo_url ?? null,
      businessValidityMonths: user.business?.validity_months ?? null,
      businessPrimaryColor: user.business?.primary_color ?? null,
      businessPrimaryForeground: user.business?.primary_foreground ?? null,
      photoUrl: user.photo_url ?? null,
      permissions: toPermissions(user.permissions),
      plan: toPlanState(user.plan),
    },
  };
}
