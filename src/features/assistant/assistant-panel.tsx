"use client";

import { PanelLeft, SquarePen, X } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { AssistantComposer } from "./assistant-composer";
import { AssistantDrawer, AssistantRail } from "./assistant-sidebar";
import { AssistantThread } from "./assistant-thread";
import type { AssistantChat } from "./use-assistant-chat";

type AssistantPanelProps = {
  open: boolean;
  chat: AssistantChat;
  onClose: () => void;
};

const headerButtonClasses =
  "flex size-11 shrink-0 items-center justify-center rounded-md text-ink-300 transition-[background-color,color,opacity,transform] duration-150 ease-out hover:bg-white/10 hover:text-white active:scale-97 disabled:pointer-events-none disabled:opacity-40 lg:text-muted lg:hover:bg-surface-muted lg:hover:text-foreground";

const desktopQuery = "(min-width: 64rem)";

export function AssistantPanel({ open, chat, onClose }: AssistantPanelProps) {
  const t = useTranslations("assistant");
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const canStartOver = chat.messages.length > 0;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
      if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const desktop = window.matchMedia(desktopQuery);
    const closeOnDesktop = () => {
      if (desktop.matches) setMenuOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);

    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  function closePanel() {
    setMenuOpen(false);
    onClose();
  }

  function closeMenu() {
    setMenuOpen(false);
    window.requestAnimationFrame(() => menuButtonRef.current?.focus());
  }

  function focusInput() {
    if (window.matchMedia("(pointer: fine)").matches) {
      window.requestAnimationFrame(() => inputRef.current?.focus());
    }
  }

  function askToStartOver() {
    setMenuOpen(false);
    setConfirming(true);
  }

  function startOver() {
    chat.reset();
    setConfirming(false);
    focusInput();
  }

  const menu = {
    canStartOver,
    pending: chat.pending,
    onNew: askToStartOver,
    onAsk: (question: string) => {
      chat.send(question);
      setMenuOpen(false);
      focusInput();
    },
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        if (event.target !== dialogRef.current) return;
        event.preventDefault();
        if (menuOpen) closeMenu();
        else closePanel();
      }}
      onClose={(event) => {
        if (event.target === dialogRef.current && open) closePanel();
      }}
      className="assistant-dialog fixed inset-0 z-50 m-0 h-dvh max-h-none w-full max-w-none overflow-clip bg-transparent p-0 text-foreground backdrop:bg-transparent"
    >
      <div className="assistant-surface relative flex h-full bg-background">
        <AssistantRail {...menu} />
        <div inert={menuOpen} className="flex min-w-0 flex-1 flex-col">
          <header className="relative isolate overflow-clip rounded-b-xl bg-brand-950 text-white shadow-md lg:rounded-none lg:bg-background lg:text-foreground lg:shadow-none">
            <span aria-hidden className="absolute -top-16 right-8 -z-10 size-40 rounded-full bg-brand-600/60 blur-3xl lg:hidden" />
            <div className="mx-auto flex h-20 w-full max-w-cashier items-center gap-2 px-4 lg:h-18">
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label={t("openMenu")}
                aria-expanded={menuOpen}
                className={`${headerButtonClasses} lg:hidden`}
              >
                <PanelLeft aria-hidden strokeWidth={1.75} className="size-5" />
              </button>
              <div className="flex min-w-0 flex-1 flex-col lg:sr-only">
                <h2 id={titleId} className="truncate text-base font-semibold sm:text-subheading">
                  {t("title")}
                </h2>
                <p className="truncate text-sm text-ink-300">{t("subtitle")}</p>
              </div>
              <span className="hidden flex-1 lg:block" />
              <button
                type="button"
                onClick={askToStartOver}
                disabled={!canStartOver}
                aria-label={t("newChat")}
                className={`${headerButtonClasses} lg:hidden`}
              >
                <SquarePen aria-hidden strokeWidth={1.75} className="size-5" />
              </button>
              <button type="button" onClick={closePanel} aria-label={t("close")} className={headerButtonClasses}>
                <X aria-hidden strokeWidth={1.75} className="size-5" />
              </button>
            </div>
          </header>
          <AssistantThread chat={chat} open={open} onNavigate={closePanel} />
          <AssistantComposer chat={chat} inputRef={inputRef} />
        </div>
        <AssistantDrawer {...menu} open={menuOpen} onClose={closeMenu} />
        <span aria-hidden className="assistant-veil pointer-events-none absolute inset-0 z-20 bg-brand-950 text-white dark:bg-brand-900">
          <Image
            unoptimized
            src="/mascot/still.webp"
            alt=""
            width={276}
            height={216}
            className="assistant-veil-mark absolute h-auto w-20 lg:w-28"
          />
        </span>
      </div>
      <Dialog open={confirming} onClose={() => setConfirming(false)} title={t("newChatTitle")}>
        <p className="text-base text-muted">{t("newChatBody")}</p>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={() => setConfirming(false)}>
            {t("newChatKeep")}
          </Button>
          <Button variant="danger" onClick={startOver}>
            {t("newChatConfirm")}
          </Button>
        </div>
      </Dialog>
    </dialog>
  );
}
