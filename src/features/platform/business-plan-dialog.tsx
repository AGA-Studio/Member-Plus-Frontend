"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useActionState, useId, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast-provider";
import { usePlanName } from "@/features/plans/use-plan-name";
import type { Plan } from "@/lib/domain";
import { formatMoney } from "@/lib/format";
import { maximumPlatformUnitPriceCents } from "@/lib/platform-plan";
import { useGuardedAction } from "@/lib/use-action-guard";
import { useNotifyOnce } from "@/lib/use-notify-once";
import { updateBusinessPlanAction, type BusinessPlanActionState } from "./actions";

type BusinessPlanDialogProps = {
  id: number;
  name: string;
  currentPlanKey: string | null;
  plans: Plan[] | null;
  className?: string;
};

export function BusinessPlanDialog({
  id,
  name,
  currentPlanKey,
  plans,
  className,
}: BusinessPlanDialogProps) {
  const t = useTranslations("platform.detail.planAssignment");
  const plansCopy = useTranslations("plans");
  const toasts = useTranslations("toasts");
  const format = useFormatter();
  const planName = usePlanName();
  const { show } = useToast();
  const [open, setOpen] = useState(false);
  const catalogErrorId = useId();
  const availablePlans = plans ?? [];
  const currentPlan = availablePlans.find((plan) => plan.key === currentPlanKey);
  const initialPlan = currentPlan ?? availablePlans[0];
  const initialState: BusinessPlanActionState = {
    status: "idle",
    values: { planId: initialPlan ? String(initialPlan.id) : "", price: "" },
    errors: {},
  };
  const guardedUpdate = useGuardedAction(
    updateBusinessPlanAction.bind(null, id),
    t("errors.unavailable"),
  );
  const [state, formAction, pending] = useActionState(guardedUpdate, initialState);
  const [acknowledgedState, setAcknowledgedState] = useState(state);
  const visible = open && !(state.status === "assigned" && state !== acknowledgedState);
  const assignedPlan = availablePlans.find((plan) => String(plan.id) === state.values.planId);
  const options = availablePlans.map((plan) => ({
    value: String(plan.id),
    label: `${planName(plan)} · ${
      plan.priceCents === 0
        ? plansCopy("free")
        : plansCopy("monthly", { price: formatMoney(format, plan.priceCents) })
    }`,
  }));

  useNotifyOnce(state, state.status === "assigned", () => {
    show("success", toasts("businessPlanAssigned", { plan: assignedPlan ? planName(assignedPlan) : "" }));
  });

  function openDialog() {
    setAcknowledgedState(state);
    setOpen(true);
  }

  return (
    <div className={className}>
      <Button
        variant="outline"
        fullWidth
        disabled={availablePlans.length === 0}
        aria-describedby={availablePlans.length === 0 ? catalogErrorId : undefined}
        onClick={openDialog}
      >
        {t("open")}
      </Button>
      {availablePlans.length === 0 ? (
        <p id={catalogErrorId} className="mt-2 text-sm text-muted">
          {t("catalogUnavailable")}
        </p>
      ) : null}
      <Dialog open={visible} onClose={() => setOpen(false)} title={t("title", { name })}>
        <form action={formAction} noValidate className="flex flex-col gap-5">
          {state.errors.form ? <Alert tone="danger">{t(`errors.${state.errors.form}`)}</Alert> : null}
          <SelectField
            name="planId"
            label={t("planLabel")}
            options={options}
            defaultValue={state.values.planId}
          />
          <TextField
            name="price"
            label={t("priceLabel")}
            optional
            inputMode="decimal"
            defaultValue={state.values.price}
            hint={t("priceHint")}
            error={
              state.errors.price
                ? t("errors.priceInvalid", {
                    min: formatMoney(format, 0),
                    max: formatMoney(format, maximumPlatformUnitPriceCents),
                  })
                : undefined
            }
          />
          <Alert tone="info">{t("note")}</Alert>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" loading={pending}>
              {pending ? t("submitting") : t("submit")}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
