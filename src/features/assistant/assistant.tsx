"use client";

import { Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { MascotPlayer } from "@/features/mascot/mascot-player";
import { useMascotRoutine } from "@/features/mascot/use-mascot-routine";
import { usePlanLock } from "@/features/plans/plan-access";
import { PlanLockDialog } from "@/features/plans/plan-lock";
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
  const replyId = chat.messages.at(-1)?.role === "assistant" ? chat.messages.at(-1)?.id ?? null : null;
  const mascot = useMascotRoutine({ paused: open || lockOpen, pending: chat.pending, replyId });

  useEffect(() => {
    if (failure !== "sessionExpired") return;

    reset();
    router.replace("/login?toast=sessionExpired");
  }, [failure, reset, router]);

  return (
    <>
      <button
        type="button"
        onPointerEnter={mascot.onAttention}
        onFocus={mascot.onAttention}
        onClick={() => {
          mascot.onAttention();
          if (locked) setLockOpen(true);
          else setOpen(true);
        }}
        aria-label={locked ? t("openLocked") : t("open")}
        aria-haspopup="dialog"
        aria-expanded={open || lockOpen}
        className="fixed right-2 bottom-20 z-20 h-14 w-20 rounded-lg transition-[opacity,scale] duration-200 ease-out group-has-data-sticky-bar/shell:bottom-40 hover:scale-105 active:scale-97 lg:right-4 lg:bottom-4 lg:h-18 lg:w-28 lg:group-has-data-sticky-bar/shell:bottom-24 print:hidden starting:scale-95 starting:opacity-0"
      >
        <MascotPlayer
          clip={mascot.clip}
          paused={open || lockOpen}
          onCycle={mascot.onCycle}
          className="pointer-events-none absolute bottom-0 left-0 w-20 lg:w-28"
        />
        {locked ? (
          <span className="absolute -top-1 -right-1 flex size-6 items-center justify-center rounded-full border border-border bg-surface text-foreground shadow-sm">
            <Lock aria-hidden strokeWidth={1.75} className="size-3.5" />
          </span>
        ) : null}
      </button>
      <PlanLockDialog kind="ai" open={lockOpen} onClose={() => setLockOpen(false)} />
      <AssistantPanel
        open={open}
        chat={chat}
        onClose={() => {
          mascot.onAttention();
          setOpen(false);
        }}
      />
    </>
  );
}
