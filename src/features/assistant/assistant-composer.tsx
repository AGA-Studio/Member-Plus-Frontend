"use client";

import { ArrowUp, Square } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent, type KeyboardEvent, type RefObject } from "react";
import { messageMaxLength } from "@/lib/assistant";
import { cx } from "@/lib/cx";
import { suggestions } from "./suggestions";
import type { AssistantChat } from "./use-assistant-chats";

const counterThreshold = messageMaxLength - 200;

type AssistantComposerProps = {
  chat: AssistantChat;
  inputRef: RefObject<HTMLTextAreaElement | null>;
};

function fitHeight(element: HTMLTextAreaElement) {
  element.style.height = "auto";
  element.style.height = `${element.scrollHeight}px`;
}

export function AssistantComposer({ chat, inputRef }: AssistantComposerProps) {
  const t = useTranslations("assistant");
  const locale = useLocale();
  const [draft, setDraft] = useState("");
  const canSend = draft.trim() !== "" && !chat.pending;
  const privacyPath = locale.startsWith("en") ? "/en/privacy" : "/privacidad";

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!chat.send(draft)) return;

    setDraft("");
    const input = inputRef.current;
    if (input) input.style.height = "auto";
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;

    event.preventDefault();
    submit();
  }

  const iconClasses = "absolute size-5 transition-[opacity,scale,translate] duration-200 ease-out";

  return (
    <div className="mx-auto flex w-full max-w-cashier flex-col gap-2 px-4 pt-1 pb-4">
      {chat.messages.length > 0 ? (
        <ul aria-label={t("quickQuestions")} className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1">
          {suggestions.map(({ key, icon: Icon }) => (
            <li key={key} className="shrink-0 transition-[opacity,translate] duration-250 ease-out starting:translate-y-2 starting:opacity-0">
              <button
                type="button"
                disabled={chat.pending}
                onClick={() => chat.send(t(`suggestions.${key}`))}
                className="flex h-11 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm whitespace-nowrap text-foreground shadow-xs transition-[background-color,border-color,opacity,transform] duration-150 ease-out hover:border-primary hover:bg-primary-soft active:scale-97 disabled:pointer-events-none disabled:opacity-50"
              >
                <Icon aria-hidden strokeWidth={1.75} className="size-4 text-primary-text" />
                {t(`chips.${key}`)}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <form
        onSubmit={submit}
        className="flex items-end gap-2 rounded-xl border border-border-strong bg-surface p-2 shadow-lg ring-4 ring-transparent transition-[border-color,box-shadow] duration-200 ease-out focus-within:border-primary focus-within:ring-primary-soft"
      >
        <textarea
          ref={inputRef}
          rows={1}
          value={draft}
          maxLength={messageMaxLength}
          aria-label={t("inputLabel")}
          placeholder={t("placeholder")}
          onChange={(event) => {
            setDraft(event.target.value);
            fitHeight(event.target);
          }}
          onKeyDown={handleKeyDown}
          className="max-h-40 min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 text-base text-foreground outline-none placeholder:text-muted"
        />
        <button
          type={chat.pending ? "button" : "submit"}
          onClick={
            chat.pending
              ? (event) => {
                  event.preventDefault();
                  chat.stop();
                }
              : undefined
          }
          disabled={!chat.pending && !canSend}
          aria-label={chat.pending ? t("stop") : t("send")}
          className="relative flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-[background-color,opacity,scale] duration-200 ease-out hover:bg-primary-hover active:scale-90 disabled:scale-90 disabled:opacity-40"
        >
          <ArrowUp aria-hidden strokeWidth={1.75} className={cx(iconClasses, chat.pending && "-translate-y-4 opacity-0")} />
          <Square
            aria-hidden
            strokeWidth={1.75}
            className={cx(iconClasses, "fill-current", !chat.pending && "scale-50 opacity-0")}
          />
        </button>
      </form>
      <p className="text-center text-xs text-muted">
        {draft.length > counterThreshold ? (
          <span className="mr-2 font-semibold tabular-nums">
            {t("counter", { count: draft.length, max: messageMaxLength })}
          </span>
        ) : null}
        {t.rich("privacy", {
          link: (chunks) => (
            <a href={privacyPath} target="_blank" rel="noopener" className="font-semibold underline underline-offset-4">
              {chunks}
            </a>
          ),
        })}
      </p>
    </div>
  );
}
