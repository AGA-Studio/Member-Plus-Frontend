import { cookies } from "next/headers";
import { Reveal } from "@/components/ui/reveal";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TenantTheme } from "@/components/ui/tenant-theme";
import { Assistant } from "@/features/assistant/assistant";
import { BottomNav } from "@/features/business/bottom-nav";
import { Sidebar } from "@/features/business/sidebar";
import { Topbar } from "@/features/business/topbar";
import { PlanAccessProvider } from "@/features/plans/plan-access";
import { getPlanAccess } from "@/lib/api/plan-access";
import { cx } from "@/lib/cx";
import { can } from "@/lib/permissions";
import { brandingAllowed } from "@/lib/plan";
import { requirePermission } from "@/lib/session";
import { tenantThemeClassName } from "@/lib/tenant-theme";
import { parseTheme, themeCookieName } from "@/lib/theme";

export default async function BusinessLayout({ children }: LayoutProps<"/">) {
  const user = await requirePermission("customers.manage");
  const theme = parseTheme((await cookies()).get(themeCookieName)?.value);
  const assisted = can(user, "ai.chat");
  const planAccess = await getPlanAccess(user);

  return (
    <PlanAccessProvider access={planAccess} canManagePlan={can(user, "business.manage")}>
      <div className={`${tenantThemeClassName} group/shell flex h-dvh overflow-hidden bg-background`}>
        <TenantTheme
          color={brandingAllowed(user.plan) ? user.businessPrimaryColor : null}
          foreground={brandingAllowed(user.plan) ? user.businessPrimaryForeground : null}
        />
        <Reveal variant="entrance" className="hidden shrink-0 origin-top-left lg:flex">
          <Sidebar
            permissions={user.permissions}
            businessName={user.businessName}
            businessInitials={user.businessInitials}
            businessLogoUrl={user.businessLogoUrl}
          />
        </Reveal>
        <div className="flex min-w-0 flex-1 flex-col">
          <Reveal variant="entrance" index={1} className="relative z-20 shrink-0 px-4 pt-4 sm:px-6 lg:px-8 lg:pt-5">
            <Topbar
              userId={user.id}
              fullName={user.fullName}
              photoUrl={user.photoUrl}
              role={user.role}
              permissions={user.permissions}
              theme={theme}
            />
          </Reveal>
          <ScrollArea>
            <div className={cx("flex flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8", assisted && "pb-24 lg:pb-32")}>
              {children}
            </div>
          </ScrollArea>
          <Reveal variant="entrance" className="shrink-0 lg:hidden">
            <BottomNav permissions={user.permissions} />
          </Reveal>
        </div>
        {assisted ? <Assistant key={user.id} /> : null}
      </div>
    </PlanAccessProvider>
  );
}
