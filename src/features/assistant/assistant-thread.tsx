"use client";

import { ArrowDown, ArrowRight, ArrowUpRight, CircleAlert, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, buttonStyles } from "@/components/ui/button";
import type { AssistantFailure } from "@/lib/assistant";
import { cx } from "@/lib/cx";
import { AssistantMessage, ScrollReveal } from "./assistant-message";
import { AssistantOrb } from "./assistant-orb";
import { suggestions } from "./suggestions";
import type { AssistantChat } from "./use-assistant-chats";

const bottomThreshold = 80;
const typingDots = ["animate-typing-first", "animate-typing-second", "animate-typing-third"] as const;

function Typing() {
  const t = useTranslations("assistant");

  return (
    <ScrollReveal origin="left">
      <div role="status" className="flex items-center gap-3">
        <AssistantOrb size="sm" alive />
        <span className="flex h-11 items-center gap-1.5 rounded-xl rounded-tl-xs border border-border bg-surface px-4 shadow-sm">
          {typingDots.map((animation) => (
            <span key={animation} aria-hidden className={cx("size-2 rounded-full bg-primary", animation)} />
          ))}
          <span className="sr-only">{t("typing")}</span>
        </span>
      </div>
    </ScrollReveal>
  );
}

type FailureProps = {
  failure: AssistantFailure;
  onRetry: () => void;
  onNavigate: () => void;
};

function Failure({ failure, onRetry, onNavigate }: FailureProps) {
  const t = useTranslations("assistant");

  return (
    <ScrollReveal origin="left">
      <div role="alert" className="flex items-start gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-warning-soft text-warning-text">
          <CircleAlert aria-hidden strokeWidth={1.75} className="size-5" />
        </span>
        <div className="flex flex-col items-start gap-3">
          <p className="text-base text-foreground">{t(`failures.${failure}`)}</p>
          {failure === "planRequired" ? (
            <Link href="/plan" onClick={onNavigate} className={buttonStyles({ variant: "secondary", size: "md" })}>
              {t("seePlans")}
              <ArrowRight aria-hidden strokeWidth={1.75} className="size-4" />
            </Link>
          ) : failure === "sessionExpired" ? null : (
            <Button variant="secondary" onClick={onRetry}>
              <RotateCcw aria-hidden strokeWidth={1.75} className="size-4" />
              {t("retry")}
            </Button>
          )}
        </div>
      </div>
    </ScrollReveal>
  );
}

type WelcomeProps = {
  userName: string;
  onAsk: (question: string) => void;
};

const welcomeEntrance =
  "transition-[opacity,translate,scale] duration-280 ease-out starting:translate-y-4 starting:scale-95 starting:opacity-0";
const tileDelays = ["delay-150", "delay-190", "delay-230", "delay-270"] as const;

function Welcome({ userName, onAsk }: WelcomeProps) {
  const t = useTranslations("assistant");

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center sm:gap-8">
      <div className="flex flex-col items-center gap-4">
        <span className={cx(welcomeEntrance, "delay-80 lg:hidden")}>
          <span className="animate-float flex">
            <AssistantOrb size="lg" alive />
          </span>
        </span>
        <h3 className={cx("text-title tracking-display text-foreground sm:text-display", welcomeEntrance, "delay-100")}>
          {t.rich("greeting", {
            name: userName,
            accent: (chunks) => <span className="text-primary-text">{chunks}</span>,
          })}
        </h3>
        <p className={cx("max-w-auth text-base text-muted", welcomeEntrance, "delay-120")}>{t("intro")}</p>
      </div>
      <ul className="grid w-full grid-cols-2 gap-3 sm:gap-4">
        {suggestions.map(({ key, icon: Icon }, index) => (
          <li key={key} className={cx(welcomeEntrance, tileDelays[index])}>
            <button
              type="button"
              onClick={() => onAsk(t(`suggestions.${key}`))}
              className="group flex h-full w-full flex-col items-start gap-3 rounded-xl border border-border bg-surface p-4 text-left shadow-sm transition-[background-color,border-color,translate,scale,box-shadow] duration-200 ease-out hover:-translate-y-1 hover:border-primary hover:shadow-md active:scale-97 sm:p-5"
            >
              <span className="flex w-full items-center justify-between">
                <span className="flex size-11 items-center justify-center rounded-md bg-primary-soft text-primary-text transition-[scale,rotate] duration-200 ease-out group-hover:scale-110 group-hover:-rotate-6">
                  <Icon aria-hidden strokeWidth={1.75} className="size-5" />
                </span>
                <ArrowUpRight
                  aria-hidden
                  strokeWidth={1.75}
                  className="size-5 text-muted transition-[translate,color] duration-200 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary-text"
                />
              </span>
              <span className="text-sm font-semibold text-foreground sm:text-base">{t(`suggestions.${key}`)}</span>
              <span className="hidden text-sm text-muted sm:block">{t(`hints.${key}`)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

type AssistantThreadProps = {
  chat: AssistantChat;
  open: boolean;
  userName: string;
  onNavigate: () => void;
};

export function AssistantThread({ chat, open, userName, onNavigate }: AssistantThreadProps) {
  const t = useTranslations("assistant");
  const { messages, pending, failure } = chat;
  const scrollerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const followRef = useRef(true);
  const lastTopRef = useRef(0);
  const [atBottom, setAtBottom] = useState(true);
  const [scrolled, setScrolled] = useState(false);

  const scrollToBottom = useCallback((smooth: boolean) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    if (scroller.dataset.empty) {
      scroller.scrollTop = 0;
      return;
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroller.scrollTo({ top: scroller.scrollHeight, behavior: smooth && !reduced ? "smooth" : "auto" });
  }, []);

  function handleScroll() {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    const { scrollTop, scrollHeight, clientHeight } = scroller;
    const distance = scrollHeight - scrollTop - clientHeight;
    const near = distance < bottomThreshold;
    if (distance <= 1) followRef.current = true;
    else if (scrollTop < lastTopRef.current) followRef.current = false;
    else if (near) followRef.current = true;
    lastTopRef.current = scrollTop;
    setAtBottom(near || followRef.current);
    setScrolled(scrollTop > 4);
  }

  const lastRole = messages.at(-1)?.role;

  useEffect(() => {
    if (lastRole === "user") followRef.current = true;
    if (followRef.current) scrollToBottom(true);
  }, [messages.length, pending, failure, lastRole, scrollToBottom]);

  useEffect(() => {
    if (open && followRef.current) scrollToBottom(false);
  }, [open, scrollToBottom]);

  useEffect(() => {
    const content = contentRef.current;
    if (!content || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => {
      if (followRef.current) {
        scrollToBottom(true);
        return;
      }
      const scroller = scrollerRef.current;
      if (scroller) setAtBottom(scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < bottomThreshold);
    });
    observer.observe(content);

    return () => observer.disconnect();
  }, [scrollToBottom]);

  const empty = messages.length === 0;

  return (
    <div className="relative isolate flex min-h-0 flex-1 flex-col">
      <span aria-hidden className="assistant-canvas absolute inset-0 -z-10 overflow-clip">
        <span className="animate-drift absolute -top-24 -right-16 size-80 rounded-full bg-primary/10 blur-3xl" />
        <span className="animate-drift-reverse absolute -bottom-24 -left-16 size-80 rounded-full bg-accent-400/10 blur-3xl" />
      </span>
      <span
        aria-hidden
        className={cx(
          "pointer-events-none absolute inset-x-0 -top-px z-10 h-px bg-border shadow-md transition-opacity duration-200 ease-out",
          !scrolled && "opacity-0",
        )}
      />
      <div
        ref={scrollerRef}
        data-empty={empty || undefined}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto overscroll-contain"
      >
        <div ref={contentRef} className="mx-auto flex min-h-full w-full max-w-cashier flex-col px-4 py-6">
          {empty ? (
            <Welcome userName={userName} onAsk={chat.send} />
          ) : (
            <div className="flex flex-col gap-6">
              <ol aria-live="polite" className="flex flex-col gap-6">
                {messages.map((message) => (
                  <AssistantMessage key={message.id} message={message} onShown={chat.markShown} />
                ))}
              </ol>
              {pending ? <Typing /> : null}
              {failure ? <Failure failure={failure} onRetry={chat.retry} onNavigate={onNavigate} /> : null}
            </div>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={() => {
          followRef.current = true;
          scrollToBottom(true);
        }}
        aria-label={t("scrollDown")}
        tabIndex={atBottom || empty ? -1 : 0}
        aria-hidden={atBottom || empty}
        className={cx(
          "absolute bottom-3 left-1/2 z-10 flex size-11 -translate-x-1/2 items-center justify-center rounded-full border border-border bg-surface text-foreground shadow-md transition-[opacity,translate,scale] duration-200 ease-out hover:bg-surface-muted active:scale-97",
          (atBottom || empty) && "pointer-events-none translate-y-3 scale-90 opacity-0",
        )}
      >
        <ArrowDown aria-hidden strokeWidth={1.75} className="size-5" />
      </button>
    </div>
  );
}
