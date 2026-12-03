import { ScrollArea } from "@/components/ui/scroll-area";
import { TenantTheme } from "@/components/ui/tenant-theme";
import { CashierHeader } from "@/features/cashier/cashier-header";
import { PlanAccessProvider } from "@/features/plans/plan-access";
import { getPlanAccess } from "@/lib/api/plan-access";
import { brandingAllowed } from "@/lib/plan";
import { requireCounter } from "@/lib/session";
import { tenantThemeClassName } from "@/lib/tenant-theme";

export default async function CashierLayout({ children }: LayoutProps<"/caja">) {
  const user = await requireCounter();
  const planAccess = await getPlanAccess(user);

  return (
    <div className={`${tenantThemeClassName} flex h-dvh flex-col overflow-hidden bg-background`}>
      <TenantTheme
        color={brandingAllowed(user.plan) ? user.businessPrimaryColor : null}
        foreground={brandingAllowed(user.plan) ? user.businessPrimaryForeground : null}
      />
      <PlanAccessProvider access={planAccess} canManagePlan={false}>
        <CashierHeader />
      </PlanAccessProvider>
      <ScrollArea>
        <div className="flex min-h-full flex-col px-4 py-8 sm:px-6 lg:px-8 lg:py-12">{children}</div>
      </ScrollArea>
    </div>
  );
}
