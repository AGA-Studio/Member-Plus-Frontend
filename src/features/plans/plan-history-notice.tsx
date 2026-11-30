"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { useCanManagePlan, usePlanHistoryDays } from "./plan-access";

export function PlanHistoryNotice() {
  const t = useTranslations("plans.locks");
  const days = usePlanHistoryDays();
  const canManage = useCanManagePlan();

  if (days === null) return null;

  return (
    <Alert tone="info">
      <p>{t("history", { days })}</p>
      {canManage ? (
        <Link href="/plan" className="flex h-11 w-fit items-center rounded-sm font-semibold underline">
          {t("viewPlans")}
        </Link>
      ) : null}
    </Alert>
  );
}
