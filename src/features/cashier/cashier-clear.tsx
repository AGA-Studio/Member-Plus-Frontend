"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { cx } from "@/lib/cx";

const exitMilliseconds = 180;

const CashierClearContext = createContext({ clearing: false, clear: () => {} });

export function useCashierClear() {
  return useContext(CashierClearContext);
}

export function CashierClearProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const [navigating, startTransition] = useTransition();
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function clear() {
    if (leaving || navigating) return;

    setLeaving(true);
    timer.current = window.setTimeout(() => {
      startTransition(() => {
        router.replace("/caja");
        setLeaving(false);
      });
    }, exitMilliseconds);
  }

  return <CashierClearContext value={{ clearing: leaving || navigating, clear }}>{children}</CashierClearContext>;
}

type ClearableProps = {
  motion: "lift" | "fade";
  children: ReactNode;
};

export function Clearable({ motion, children }: ClearableProps) {
  const { clearing } = useCashierClear();

  return (
    <div
      inert={clearing}
      className={cx(
        "ease-out",
        motion === "lift" ? "transition-[opacity,translate,scale]" : "transition-opacity",
        clearing ? "opacity-0 duration-150" : "duration-250",
        clearing && motion === "lift" && "-translate-y-3 scale-95",
      )}
    >
      {children}
    </div>
  );
}
