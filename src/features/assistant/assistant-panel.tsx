"use client";

import { History, SquarePen, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast-provider";
import type { Conversation } from "@/lib/assistant";
import { AssistantComposer } from "./assistant-composer";
import { AssistantMark } from "./assistant-mark";
import { AssistantDrawer, AssistantRail } from "./assistant-sidebar";
import { AssistantThread } from "./assistant-thread";
import type { AssistantChat } from "./use-assistant-chats";

type AssistantPanelProps = {
  open: boolean;
  userName: string;
  chat: AssistantChat;
  onClose: () => void;
};

const headerButtonClasses =
  "flex size-11 shrink-0 items-center justify-center rounded-md text-ink-300 transition-[background-color,color,opacity,transform] duration-150 ease-out hover:bg-white/10 hover:text-white active:scale-97 disabled:pointer-events-none disabled:opacity-40 lg:text-muted lg:hover:bg-surface-muted lg:hover:text-foreground";

const desktopQuery = "(min-width: 64rem)";

export function AssistantPanel({ open, userName, chat, onClose }: AssistantPanelProps) {
  const t = useTranslations("assistant");
  const { show } = useToast();
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const historyButtonRef = useRef<HTMLButtonElement>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [removal, setRemoval] = useState<{ conversation: Conversation; open: boolean } | null>(null);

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
      if (desktop.matches) setHistoryOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);

    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  function closePanel() {
    setHistoryOpen(false);
    onClose();
  }

  function closeHistory() {
    setHistoryOpen(false);
    window.requestAnimationFrame(() => historyButtonRef.current?.focus());
  }

  function showConversation(change: () => void) {
    change();
    setHistoryOpen(false);
    if (window.matchMedia("(pointer: fine)").matches) {
      window.requestAnimationFrame(() => inputRef.current?.focus());
    }
  }

  function confirmRemoval() {
    if (!removal) return;

    chat.remove(removal.conversation.id);
    setRemoval({ ...removal, open: false });
    show("success", t("deleted"));
  }

  function keepConversation() {
    setRemoval((current) => (current ? { ...current, open: false } : current));
  }

  const history = {
    conversations: chat.conversations,
    activeId: chat.activeId,
    onNew: () => showConversation(chat.startNew),
    onSelect: (id: string) => showConversation(() => chat.select(id)),
    onRemove: (conversation: Conversation) => setRemoval({ conversation, open: true }),
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        if (event.target !== dialogRef.current) return;
        event.preventDefault();
        if (historyOpen) closeHistory();
        else closePanel();
      }}
      onClose={(event) => {
        if (event.target === dialogRef.current && open) closePanel();
      }}
      className="assistant-dialog fixed inset-0 z-50 m-0 h-dvh max-h-none w-full max-w-none overflow-clip bg-transparent p-0 text-foreground backdrop:bg-transparent"
    >
      <div className="assistant-surface relative flex h-full bg-background">
        <AssistantRail {...history} />
        <div inert={historyOpen} className="flex min-w-0 flex-1 flex-col">
          <header className="relative isolate overflow-clip rounded-b-xl bg-brand-950 text-white shadow-md lg:rounded-none lg:bg-background lg:text-foreground lg:shadow-none">
            <span aria-hidden className="animate-drift absolute -top-16 right-8 -z-10 size-40 rounded-full bg-brand-600/60 blur-3xl lg:hidden" />
            <div className="mx-auto flex h-20 w-full max-w-cashier items-center gap-2 px-4 lg:h-18">
              <button
                ref={historyButtonRef}
                type="button"
                onClick={() => setHistoryOpen(true)}
                aria-label={t("openHistory")}
                aria-expanded={historyOpen}
                className={`${headerButtonClasses} lg:hidden`}
              >
                <History aria-hidden strokeWidth={1.75} className="size-5" />
              </button>
              <div className="flex min-w-0 flex-1 flex-col lg:sr-only">
                <h2 id={titleId} className="truncate text-base font-semibold sm:text-subheading">
                  {t("title")}
                </h2>
                <p className="truncate text-sm text-ink-300">{t("subtitle")}</p>
              </div>
              <p aria-hidden className="hidden min-w-0 flex-1 truncate font-display text-subheading font-semibold lg:block">
                {chat.title ?? t("newChat")}
              </p>
              <button
                type="button"
                onClick={() => showConversation(chat.startNew)}
                disabled={chat.activeId === null}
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
          <AssistantThread
            key={chat.activeId ?? "new"}
            chat={chat}
            open={open}
            userName={userName}
            onNavigate={closePanel}
          />
          <AssistantComposer chat={chat} inputRef={inputRef} />
        </div>
        <AssistantDrawer {...history} open={historyOpen} onClose={closeHistory} />
        <span aria-hidden className="assistant-veil pointer-events-none absolute inset-0 z-20 bg-primary text-primary-foreground">
          <AssistantMark className="assistant-veil-mark absolute size-6" />
        </span>
      </div>
      <Dialog open={removal?.open ?? false} onClose={keepConversation} title={t("deleteTitle")}>
        <p className="wrap-anywhere text-base text-muted">
          {t("deleteBody", { title: removal?.conversation.title ?? "" })}
        </p>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={keepConversation}>
            {t("deleteKeep")}
          </Button>
          <Button variant="danger" onClick={confirmRemoval}>
            {t("deleteConfirm")}
          </Button>
        </div>
      </Dialog>
    </dialog>
  );
}
