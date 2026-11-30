"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, type ComponentProps } from "react";
import { cx } from "@/lib/cx";
import { AssistantHistory } from "./assistant-history";
import { AssistantOrb } from "./assistant-orb";

type HistoryProps = ComponentProps<typeof AssistantHistory>;

function Glows() {
  return (
    <>
      <span aria-hidden className="animate-drift absolute -top-24 -left-20 -z-10 size-72 rounded-full bg-brand-600/50 blur-3xl" />
      <span
        aria-hidden
        className="animate-drift-reverse absolute -right-24 bottom-8 -z-10 size-64 rounded-full bg-accent-400/20 blur-3xl"
      />
    </>
  );
}

export function AssistantRail(props: HistoryProps) {
  const t = useTranslations("assistant");

  return (
    <aside className="relative isolate hidden w-80 shrink-0 flex-col gap-6 overflow-clip bg-brand-950 p-5 text-white lg:flex">
      <Glows />
      <div aria-hidden className="flex h-11 shrink-0 items-center gap-3">
        <AssistantOrb alive />
        <p className="truncate font-display text-subheading font-bold">{t("title")}</p>
      </div>
      <AssistantHistory {...props} />
    </aside>
  );
}

type AssistantDrawerProps = HistoryProps & {
  open: boolean;
  onClose: () => void;
};

export function AssistantDrawer({ open, onClose, ...history }: AssistantDrawerProps) {
  const t = useTranslations("assistant");
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) closeRef.current?.focus();
  }, [open]);

  return (
    <div inert={!open} className={cx("absolute inset-0 z-10 lg:hidden", !open && "pointer-events-none")}>
      <div
        aria-hidden
        onClick={onClose}
        className={cx(
          "absolute inset-0 bg-ink-950/60 transition-opacity duration-200 ease-out",
          !open && "opacity-0",
        )}
      />
      <aside
        aria-label={t("history")}
        className={cx(
          "absolute inset-y-0 left-0 isolate flex w-80 max-w-5/6 flex-col gap-4 overflow-clip rounded-r-xl bg-brand-950 p-4 text-white shadow-lg transition-[translate] duration-250 ease-drawer",
          !open && "-translate-x-full",
        )}
      >
        <Glows />
        <div className="flex shrink-0 items-center gap-3">
          <AssistantOrb />
          <p className="min-w-0 flex-1 truncate font-display text-base font-bold">{t("title")}</p>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t("closeHistory")}
            className="flex size-11 shrink-0 items-center justify-center rounded-md text-ink-300 transition-[background-color,color,transform] duration-150 ease-out hover:bg-white/10 hover:text-white active:scale-97"
          >
            <X aria-hidden strokeWidth={1.75} className="size-5" />
          </button>
        </div>
        <AssistantHistory {...history} />
      </aside>
    </div>
  );
}
