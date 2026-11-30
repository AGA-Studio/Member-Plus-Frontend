"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { AssistantMark } from "./assistant-mark";
import { AssistantPanel } from "./assistant-panel";
import { useAssistantChat } from "./use-assistant-chat";

export function Assistant() {
  const t = useTranslations("assistant");
  const router = useRouter();
  const chat = useAssistantChat();
  const { failure, reset } = chat;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (failure !== "sessionExpired") return;

    reset();
    router.replace("/login?toast=sessionExpired");
  }, [failure, reset, router]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("open")}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="fixed right-4 bottom-22 z-20 flex size-14 items-center justify-center rounded-full bg-brand-950 text-white shadow-lg transition-[background-color,box-shadow,opacity,scale] duration-200 ease-out group-has-data-sticky-bar/shell:bottom-42 hover:scale-105 ring-4 ring-brand-950/15 hover:bg-brand-900 hover:ring-8 active:scale-97 lg:right-6 lg:bottom-6 lg:group-has-data-sticky-bar/shell:bottom-26 print:hidden dark:bg-brand-900 dark:ring-white/15 dark:hover:bg-brand-800 starting:scale-50 starting:opacity-0"
      >
        <AssistantMark className="size-6" />
      </button>
      <AssistantPanel open={open} chat={chat} onClose={() => setOpen(false)} />
    </>
  );
}
