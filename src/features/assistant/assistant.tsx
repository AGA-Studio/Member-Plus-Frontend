"use client";

import { Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { usePlanLock } from "@/features/plans/plan-access";
import { PlanLockDialog } from "@/features/plans/plan-lock";
import { AssistantMark } from "./assistant-mark";
import { AssistantPanel } from "./assistant-panel";
import { useAssistantChat } from "./use-assistant-chat";

export function Assistant() {
  const t = useTranslations("assistant");
  const router = useRouter();
  const chat = useAssistantChat();
  const { failure, reset } = chat;
  const [open, setOpen] = useState(false);
  const locked = usePlanLock("ai") !== null;
  const [lockOpen, setLockOpen] = useState(false);

  useEffect(() => {
    if (failure !== "sessionExpired") return;

    reset();
    router.replace("/login?toast=sessionExpired");
  }, [failure, reset, router]);

  return (
    <>
      <button
        type="button"
        onClick={() => (locked ? setLockOpen(true) : setOpen(true))}
        aria-label={locked ? t("openLocked") : t("open")}
        aria-haspopup="dialog"
        aria-expanded={open || lockOpen}
        className="fixed right-4 bottom-22 z-20 flex size-14 items-center justify-center rounded-full bg-brand-950 text-white shadow-lg transition-[background-color,box-shadow,opacity,scale] duration-200 ease-out group-has-data-sticky-bar/shell:bottom-42 hover:scale-105 ring-4 ring-brand-950/15 hover:bg-brand-900 hover:ring-8 active:scale-97 lg:right-6 lg:bottom-6 lg:group-has-data-sticky-bar/shell:bottom-26 print:hidden dark:bg-brand-900 dark:ring-white/15 dark:hover:bg-brand-800 starting:scale-50 starting:opacity-0"
      >
        <AssistantMark className="size-6" />
        {locked ? (
          <span className="absolute -top-1 -right-1 flex size-6 items-center justify-center rounded-full border border-border bg-surface text-foreground shadow-sm">
            <Lock aria-hidden strokeWidth={1.75} className="size-3.5" />
          </span>
        ) : null}
      </button>
      <PlanLockDialog kind="ai" open={lockOpen} onClose={() => setLockOpen(false)} />
      <AssistantPanel open={open} chat={chat} onClose={() => setOpen(false)} />
    </>
  );
}
