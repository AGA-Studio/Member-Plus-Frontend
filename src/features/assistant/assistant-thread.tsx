"use client";

import { ArrowDown, ArrowRight, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, buttonStyles } from "@/components/ui/button";
import { MascotPlayer } from "@/features/mascot/mascot-player";
import { roundAssistantWait, type AssistantFailure } from "@/lib/assistant";
import { cx } from "@/lib/cx";
import { AssistantAvatar } from "./assistant-avatar";
import { AssistantMessage, ScrollReveal } from "./assistant-message";
import type { AssistantChat } from "./use-assistant-chat";

const bottomThreshold = 80;
const typingDots = ["animate-typing-first", "animate-typing-second", "animate-typing-third"] as const;

function Typing({ open }: { open: boolean }) {
  const t = useTranslations("assistant");

  return (
    <ScrollReveal origin="left">
      <div role="status" className="flex items-center gap-3">
        <span aria-hidden className="flex w-16 shrink-0 justify-center">
          <MascotPlayer clip="think" paused={!open} className="w-16" />
        </span>
        <span className="flex h-11 items-center gap-1.5 rounded-xl rounded-tl-xs border border-border bg-surface px-4 shadow-sm">
          {typingDots.map((animation) => (
            <span key={animation} aria-hidden className={cx("size-2 rounded-full bg-muted", animation)} />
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
  open: boolean;
};

function Failure({ failure, onRetry, onNavigate, open }: FailureProps) {
  const t = useTranslations("assistant");
  const kind = typeof failure === "string" ? failure : failure.kind;
  let message = typeof failure === "string" ? t(`failures.${failure}`) : t("failures.rateLimited");
  const roundedWait = typeof failure === "string" ? null : roundAssistantWait(failure.retryAfterSeconds);

  if (roundedWait) {
    const wait =
      roundedWait.unit === "lessThanMinute"
        ? t("failures.rateLimitedLessThanMinute")
        : roundedWait.unit === "minute"
          ? t("failures.rateLimitedMinutes", { count: roundedWait.count })
          : t("failures.rateLimitedHours", { count: roundedWait.count });
    message = t("failures.rateLimitedWithWait", { wait });
  }

  return (
    <ScrollReveal origin="left">
      <div role="alert" className="flex items-start gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm">
        <span aria-hidden className="flex w-16 shrink-0 justify-center">
          {kind === "stopped" ? (
            <AssistantAvatar className="w-16" />
          ) : (
            <MascotPlayer clip="search" paused={!open} className="w-16" />
          )}
        </span>
        <div className="flex flex-col items-start gap-3">
          <p className="text-base text-foreground">{message}</p>
          {kind === "planRequired" ? (
            <Link href="/plan" onClick={onNavigate} className={buttonStyles({ variant: "secondary", size: "md" })}>
              {t("seePlans")}
              <ArrowRight aria-hidden strokeWidth={1.75} className="size-4" />
            </Link>
          ) : kind === "sessionExpired" ? null : (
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

function Welcome({ open }: { open: boolean }) {
  const t = useTranslations("assistant");
  const [clip, setClip] = useState<"wave" | "idle">("wave");

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
      <span className={welcomeEntrance}>
        <MascotPlayer clip={clip} paused={!open} onCycle={() => setClip("idle")} className="w-48" />
      </span>
      <h3 className={cx("text-title tracking-display text-foreground sm:text-display", welcomeEntrance, "delay-60")}>
        {t("title")}
      </h3>
    </div>
  );
}

const welcomeEntrance =
  "transition-[opacity,translate,scale] duration-200 ease-out starting:translate-y-4 starting:scale-95 starting:opacity-0";

type AssistantThreadProps = {
  chat: AssistantChat;
  open: boolean;
  onNavigate: () => void;
};

export function AssistantThread({ chat, open, onNavigate }: AssistantThreadProps) {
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
  const animatedReplyId = lastRole === "assistant" && messages.at(-1)?.fresh ? messages.at(-1)?.id : null;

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
        <span className="absolute -top-24 -right-16 size-80 rounded-full bg-primary/10 blur-3xl" />
        <span className="absolute -bottom-24 -left-16 size-80 rounded-full bg-accent-400/10 blur-3xl" />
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
            <Welcome open={open} />
          ) : (
            <div className="flex flex-col gap-6">
              <ol aria-live="polite" className="flex flex-col gap-6">
                {messages.map((message) => (
                  <AssistantMessage
                    key={message.id}
                    message={message}
                    onShown={chat.markShown}
                    open={open}
                    animate={message.id === animatedReplyId}
                  />
                ))}
              </ol>
              {pending ? <Typing open={open} /> : null}
              {failure ? (
                <Failure failure={failure} onRetry={chat.retry} onNavigate={onNavigate} open={open} />
              ) : null}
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
