import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { fetchSessionUser } from "@/lib/api/current-user";
import type { SessionUser } from "@/lib/domain";
import { can, canUseCounter, type Permission } from "./permissions";
import { roleHomePaths } from "./roles";
import { sessionCookieName } from "./session-cookie";

export { roleHomePaths };

type SessionState =
  | { status: "ok"; user: SessionUser }
  | { status: "none" }
  | { status: "unauthorized" }
  | { status: "unavailable" };

const getSessionState = cache(async (): Promise<SessionState> => {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(sessionCookieName)?.value;

  if (!accessToken) return { status: "none" };

  return fetchSessionUser(accessToken);
});

export async function getSessionUser(): Promise<SessionUser | null> {
  const state = await getSessionState();

  return state.status === "ok" ? state.user : null;
}

type GuardMode = "page" | "action";

type Allows = (user: SessionUser) => boolean;

async function guard(allows: Allows, mode: GuardMode): Promise<SessionUser> {
  const state = await getSessionState();

  if (state.status === "none") redirect("/login");
  if (state.status === "unauthorized") redirect("/login?toast=sessionExpired");
  if (state.status === "unavailable") {
    if (mode === "action") throw new Error("The service is not available");
    redirect("/sin-conexion");
  }

  const { user } = state;
  if (!allows(user)) redirect(`${roleHomePaths[user.role]}?toast=noAccess`);

  return user;
}

export async function requireSession(): Promise<SessionUser> {
  return guard(() => true, "page");
}

export async function requirePermission(permission: Permission): Promise<SessionUser> {
  return guard((user) => can(user, permission), "page");
}

export async function requireCounter(): Promise<SessionUser> {
  return guard(canUseCounter, "page");
}

export async function requireActionSession(): Promise<SessionUser> {
  return guard(() => true, "action");
}

export async function requireActionPermission(permission: Permission): Promise<SessionUser> {
  return guard((user) => can(user, permission), "action");
}

export async function requireActionCounter(): Promise<SessionUser> {
  return guard(canUseCounter, "action");
}
