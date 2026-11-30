import { ShieldCheck, SquarePen } from "lucide-react";
import { useTranslations } from "next-intl";
import { suggestions } from "./suggestions";

export type AssistantMenuProps = {
  canStartOver: boolean;
  pending: boolean;
  onNew: () => void;
  onAsk: (question: string) => void;
};

export function AssistantMenu({ canStartOver, pending, onNew, onAsk }: AssistantMenuProps) {
  const t = useTranslations("assistant");

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <button
        type="button"
        onClick={onNew}
        disabled={!canStartOver}
        className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-md border border-white/15 bg-white/10 text-base font-semibold text-white transition-[background-color,opacity,transform] duration-150 ease-out hover:bg-white/20 active:scale-97 disabled:pointer-events-none disabled:opacity-40"
      >
        <SquarePen aria-hidden strokeWidth={1.75} className="size-5" />
        {t("newChat")}
      </button>
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <p className="text-sm font-semibold text-ink-300">{t("quickQuestions")}</p>
        <ul aria-label={t("quickQuestions")} className="-mx-1 flex min-h-0 flex-col gap-2 overflow-y-auto px-1 py-1">
          {suggestions.map(({ key, icon: Icon }) => (
            <li key={key}>
              <button
                type="button"
                disabled={pending}
                onClick={() => onAsk(t(`suggestions.${key}`))}
                className="group flex min-h-13 w-full items-center gap-3 rounded-lg border border-white/10 bg-white/5 p-3 text-left text-sm text-white transition-[background-color,border-color,opacity,transform] duration-150 ease-out hover:border-white/25 hover:bg-white/15 active:scale-97 disabled:pointer-events-none disabled:opacity-50"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-white/10 transition-[scale] duration-200 ease-out group-hover:scale-110">
                  <Icon aria-hidden strokeWidth={1.75} className="size-5" />
                </span>
                {t(`suggestions.${key}`)}
              </button>
            </li>
          ))}
        </ul>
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
