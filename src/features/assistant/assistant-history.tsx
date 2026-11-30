import { CircleAlert, LoaderCircle, ShieldCheck, SquarePen, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { Conversation } from "@/lib/assistant";
import { cx } from "@/lib/cx";

type ConversationStatusProps = {
  conversation: Conversation;
};

function ConversationStatus({ conversation }: ConversationStatusProps) {
  const t = useTranslations("assistant");
  const locale = useLocale();

  if (conversation.pending) {
    return (
      <>
        <LoaderCircle aria-hidden strokeWidth={1.75} className="size-3 animate-spin" />
        {t("answering")}
      </>
    );
  }
  if (conversation.failure) {
    return (
      <>
        <CircleAlert aria-hidden strokeWidth={1.75} className="size-3" />
        {t("noAnswer")}
      </>
    );
  }

  return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(conversation.updatedAt);
}

type AssistantHistoryProps = {
  conversations: Conversation[];
  activeId: string | null;
  onNew: () => void;
  onSelect: (id: string) => void;
  onRemove: (conversation: Conversation) => void;
};

export function AssistantHistory({ conversations, activeId, onNew, onSelect, onRemove }: AssistantHistoryProps) {
  const t = useTranslations("assistant");

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5">
      <button
        type="button"
        onClick={onNew}
        className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-md border border-white/15 bg-white/10 text-base font-semibold text-white transition-[background-color,transform] duration-150 ease-out hover:bg-white/20 active:scale-97"
      >
        <SquarePen aria-hidden strokeWidth={1.75} className="size-5" />
        {t("newChat")}
      </button>
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <p className="text-sm font-semibold text-ink-300">{t("history")}</p>
        {conversations.length === 0 ? (
          <p className="rounded-lg border border-dashed border-white/20 p-4 text-sm text-ink-300">{t("historyEmpty")}</p>
        ) : (
          <ul aria-label={t("history")} className="-mx-2 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 py-1">
            {conversations.map((conversation) => {
              const current = conversation.id === activeId;

              return (
                <li
                  key={conversation.id}
                  className="group relative shrink-0 transition-[opacity,translate] duration-250 ease-out starting:-translate-x-3 starting:opacity-0"
                >
                  <span
                    aria-hidden
                    className={cx(
                      "pointer-events-none absolute inset-y-3 left-0 w-1 rounded-full bg-accent-400 transition-[opacity,scale] duration-200 ease-out",
                      !current && "scale-y-50 opacity-0",
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => onSelect(conversation.id)}
                    aria-current={current ? "true" : undefined}
                    className={cx(
                      "flex min-h-13 w-full flex-col justify-center gap-0.5 rounded-md py-2 pr-13 pl-4 text-left transition-[background-color,transform] duration-150 ease-out active:scale-97",
                      current ? "bg-white/15" : "hover:bg-white/10",
                    )}
                  >
                    <span className="w-full truncate text-sm font-semibold text-white">{conversation.title}</span>
                    <span className="flex items-center gap-1.5 text-xs text-ink-300">
                      <ConversationStatus conversation={conversation} />
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemove(conversation)}
                    aria-label={t("deleteChat", { title: conversation.title })}
                    className="absolute inset-y-0 right-1 my-auto flex size-11 items-center justify-center rounded-md text-ink-300 transition-[background-color,color,opacity,transform] duration-150 ease-out hover:bg-white/10 hover:text-white active:scale-97 lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100"
                  >
                    <Trash2 aria-hidden strokeWidth={1.75} className="size-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="flex shrink-0 items-start gap-3 rounded-lg border border-white/10 bg-white/5 p-3 text-xs text-ink-200">
        <ShieldCheck aria-hidden strokeWidth={1.75} className="size-5 shrink-0" />
        <p>
          {t("readOnly")} {t("historyNote")}
        </p>
      </div>
    </div>
  );
}
