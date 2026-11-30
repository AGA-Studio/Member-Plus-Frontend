"use client";

import { ArrowRight, Lock } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button, buttonStyles } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { PlanLock } from "@/lib/plan";
import { useCanManagePlan, usePlanLock } from "./plan-access";
import { usePlanName } from "./use-plan-name";

function PlanLockDetail({ kind }: { kind: PlanLock }) {
  const t = useTranslations("plans.locks");
  const planName = usePlanName();
  const canManage = useCanManagePlan();
  const upgrade = usePlanLock(kind)?.upgrade;

  return (
    <>
      <span className="text-base text-foreground">{t(`messages.${kind}`)}</span>
      <span className="text-sm text-muted">
        {upgrade ? `${t("upgrade", { plan: planName(upgrade) })} ` : null}
        {canManage ? null : t("askAdmin")}
      </span>
    </>
  );
}

type PlanLockDialogProps = {
  kind: PlanLock;
  open: boolean;
  onClose: () => void;
  onNavigate?: () => void;
};

export function PlanLockDialog({ kind, open, onClose, onNavigate }: PlanLockDialogProps) {
  const t = useTranslations("plans.locks");
  const common = useTranslations("common");
  const canManage = useCanManagePlan();

  return (
    <Dialog open={open} onClose={onClose} title={t("title")}>
      <div className="flex items-start gap-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary-text">
          <Lock aria-hidden strokeWidth={1.75} className="size-5" />
        </span>
        <p className="flex flex-col gap-1">
          <PlanLockDetail kind={kind} />
        </p>
      </div>
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>
          {common("close")}
        </Button>
        {canManage ? (
          <Link
            href="/plan"
            onClick={() => {
              onClose();
              onNavigate?.();
            }}
            className={buttonStyles({ variant: "primary", size: "md" })}
          >
            {t("viewPlans")}
            <ArrowRight aria-hidden strokeWidth={1.75} className="size-4" />
          </Link>
        ) : null}
      </div>
    </Dialog>
  );
}

type PlanLockButtonProps = {
  kind: PlanLock;
  label: string;
  variant?: "primary" | "outline" | "ghost";
  size?: "sm" | "md";
};

export function PlanLockButton({ kind, label, variant = "outline", size = "md" }: PlanLockButtonProps) {
  const t = useTranslations("plans.locks");
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant={variant} size={size} onClick={() => setOpen(true)} aria-label={t("buttonLabel", { action: label })}>
        <Lock aria-hidden strokeWidth={1.75} className="size-4" />
        {label}
      </Button>
      <PlanLockDialog kind={kind} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

type PlanLockNoteProps = {
  kind: PlanLock;
  label?: string;
  onNavigate?: () => void;
};

export function PlanLockNote({ kind, label, onNavigate }: PlanLockNoteProps) {
  const t = useTranslations("plans.locks");
  const canManage = useCanManagePlan();

  return (
    <div className="flex flex-col gap-1.5">
      {label ? <span className="text-sm font-medium text-foreground">{label}</span> : null}
      <div className="flex items-start gap-3 rounded-md border border-border bg-surface-muted p-4">
        <Lock aria-hidden strokeWidth={1.75} className="mt-0.5 size-5 shrink-0 text-muted" />
        <div className="flex flex-col items-start gap-1">
          <PlanLockDetail kind={kind} />
          {canManage ? (
            <Link
              href="/plan"
              onClick={onNavigate}
              className="flex h-11 items-center gap-2 rounded-sm text-sm font-semibold text-primary-text underline-offset-4 transition-transform duration-150 ease-out hover:underline active:scale-97"
            >
              {t("viewPlans")}
              <ArrowRight aria-hidden strokeWidth={1.75} className="size-4" />
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
