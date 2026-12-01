"use client";

import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MascotPlayer, useReducedMotionPreference } from "@/features/mascot/mascot-player";
import { countWords, limitBlocks, parseReply, revealStep, type AssistantMessage as Message } from "@/lib/assistant";
import { cx } from "@/lib/cx";
import { useInView } from "@/lib/use-in-view";
import { AssistantAvatar } from "./assistant-avatar";
import { AssistantMarkdown } from "./assistant-markdown";

const revealMilliseconds = 30;
const copiedMilliseconds = 1600;

type ScrollRevealProps = {
  origin: "left" | "right";
  children: ReactNode;
};

export function ScrollReveal({ origin, children }: ScrollRevealProps) {
  const { ref, visible } = useInView<HTMLDivElement>({ threshold: 0, rootMargin: "0px" });

  return (
    <div
      ref={ref}
      className={cx(
        "transition-[opacity,translate,scale] duration-250 ease-out",
        origin === "right" ? "origin-bottom-right" : "origin-bottom-left",
        !visible && "translate-y-4 scale-95 opacity-0",
      )}
    >
      {children}
    </div>
  );
}

function CopyButton({ content }: { content: string }) {
  const t = useTranslations("assistant");
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      return;
    }
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), copiedMilliseconds);
  }

  const iconClasses = "absolute size-4 transition-[opacity,scale] duration-200 ease-out";

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? t("copied") : t("copy")}
      className="relative flex size-11 items-center justify-center rounded-md text-muted transition-[opacity,background-color,color,transform] duration-200 ease-out hover:bg-surface-muted hover:text-foreground active:scale-97 starting:opacity-0"
    >
      <Copy aria-hidden strokeWidth={1.75} className={cx(iconClasses, copied && "scale-50 opacity-0")} />
      <Check
        aria-hidden
        strokeWidth={1.75}
        className={cx(iconClasses, "text-success-text", !copied && "scale-50 opacity-0")}
      />
    </button>
  );
}

type ReplyProps = {
  message: Message;
  onShown: (id: string) => void;
  open: boolean;
  animate: boolean;
};

function Reply({ message, onShown, open, animate }: ReplyProps) {
  const t = useTranslations("assistant");
  const blocks = useMemo(() => parseReply(message.content), [message.content]);
  const total = useMemo(() => countWords(blocks), [blocks]);
  const [streamed] = useState(animate);
  const [shown, setShown] = useState(() => (streamed ? 0 : total));
  const [mascotDone, setMascotDone] = useState(!animate);
  const reducedMotion = useReducedMotionPreference();
  const done = shown >= total;
  const mascotComplete = mascotDone || reducedMotion;
  const mascotAnimated = animate && !reducedMotion && (!done || !mascotDone);

  useEffect(() => {
    if (done) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(
      () => setShown((current) => (reduced ? total : current + revealStep(total))),
      revealMilliseconds,
    );

    return () => window.clearTimeout(timer);
  }, [done, shown, total]);

  useEffect(() => {
    if (done && mascotComplete && message.fresh) onShown(message.id);
  }, [done, mascotComplete, message.fresh, message.id, onShown]);

  return (
    <div className="flex items-start gap-3">
      <span aria-hidden className="flex w-16 shrink-0 justify-center">
        {mascotAnimated ? (
          <MascotPlayer clip="talk" paused={!open} onCycle={() => setMascotDone(true)} className="w-16" />
        ) : (
          <AssistantAvatar className="w-16" />
        )}
      </span>
      <div aria-busy={!done} className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <span className="sr-only">{t("assistantName")}</span>
        <div className="min-h-11 max-w-full rounded-xl rounded-tl-xs border border-border bg-surface px-4 py-3 shadow-sm sm:px-5 sm:py-4">
          <AssistantMarkdown blocks={done ? blocks : limitBlocks(blocks, shown)} animated={streamed} />
        </div>
        {done ? <CopyButton content={message.content} /> : null}
      </div>
    </div>
  );
}

export function AssistantMessage({ message, onShown, open, animate }: ReplyProps) {
  const t = useTranslations("assistant");

  if (message.role === "assistant") {
    return (
      <li>
        <ScrollReveal origin="left">
          <Reply message={message} onShown={onShown} open={open} animate={animate} />
        </ScrollReveal>
      </li>
    );
  }

  return (
    <li>
      <ScrollReveal origin="right">
        <div className="flex justify-end">
          <p className="max-w-5/6 whitespace-pre-wrap wrap-anywhere rounded-xl rounded-br-xs border border-primary/20 bg-primary-soft px-5 py-3 text-base text-foreground shadow-sm">
            <span className="sr-only">{t("you")} </span>
            {message.content}
          </p>
        </div>
      </ScrollReveal>
    </li>
  );
}
