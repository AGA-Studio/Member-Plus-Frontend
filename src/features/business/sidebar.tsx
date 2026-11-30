"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { BusinessLogo } from "@/components/ui/business-logo";
import { Logo } from "@/components/ui/logo";
import { Tooltip } from "@/components/ui/tooltip";
import { cx } from "@/lib/cx";
import { can, type Permission } from "@/lib/permissions";
import { LogoDialog } from "./logo-dialog";
import { navItemsFor, navSections } from "./nav-items";

type SidebarProps = {
  permissions: Permission[];
  businessName: string;
  businessInitials: string;
  businessLogoUrl: string | null;
};

const labelEnter =
  "transition-opacity duration-200 ease-out delay-100 starting:opacity-0";

export function Sidebar({ permissions, businessName, businessInitials, businessLogoUrl }: SidebarProps) {
  const t = useTranslations("business");
  const pathname = usePathname();
  const panelId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const linkRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const [expanded, setExpanded] = useState(false);
  const items = navItemsFor(permissions);
  const activeIndex = items.findIndex(
    ({ href }) => pathname === href || pathname.startsWith(`${href}/`),
  );

  useLayoutEffect(() => {
    const indicator = indicatorRef.current;
    if (!indicator) return;

    const link = linkRefs.current[activeIndex];
    indicator.style.opacity = link ? "1" : "0";
    if (link) indicator.style.translate = `0 ${link.offsetTop}px`;
  }, [activeIndex, expanded, pathname]);

  function expand() {
    setExpanded(true);
  }

  function collapse() {
    setExpanded(false);
  }

  useEffect(() => {
    if (!expanded) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
      setExpanded(false);
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [expanded]);

  return (
    <div
      className={cx(
        "relative hidden shrink-0 transition-[width] duration-300 ease-in-out lg:block",
        expanded ? "w-70" : "w-22",
      )}
    >
      <aside
        ref={panelRef}
        id={panelId}
        className={cx(
          "absolute inset-y-3 left-3 z-30 flex flex-col gap-2 overflow-hidden border border-border bg-surface p-2",
          "transition-[width,box-shadow] duration-300 ease-in-out",
          expanded ? "w-64 shadow-md" : "w-16 shadow-md",
          "rounded-xl",
        )}
      >
        <div className="flex h-12 shrink-0 items-center justify-between">
          {expanded ? (
            <>
              <Logo className={cx("ml-2 h-8 w-auto", labelEnter)} entryTarget />
              <button
                type="button"
                onClick={collapse}
                aria-label={t("sidebar.close")}
                aria-expanded
                aria-controls={panelId}
                className="flex size-12 shrink-0 items-center justify-center rounded-lg text-muted transition-[background-color,color,transform] duration-150 ease-out hover:bg-surface-muted hover:text-foreground active:scale-97"
              >
                <PanelLeftClose aria-hidden strokeWidth={1.75} className="size-5" />
              </button>
            </>
          ) : (
            <Tooltip label={t("sidebar.open")} className="shrink-0">
              <button
                type="button"
                onClick={expand}
                aria-label={t("sidebar.open")}
                aria-expanded={false}
                aria-controls={panelId}
                data-entry-target="origin"
                className="group relative flex size-12 shrink-0 items-center justify-center rounded-lg transition-[background-color,transform] duration-150 ease-out hover:bg-surface-muted active:scale-97"
              >
                <Logo
                  variant="icon"
                  className="absolute h-8 w-auto scale-100 opacity-100 transition-[opacity,scale] duration-200 ease-out group-hover:scale-75 group-hover:opacity-0 group-focus-visible:scale-75 group-focus-visible:opacity-0"
                />
                <PanelLeftOpen
                  aria-hidden
                  strokeWidth={1.75}
                  className="absolute size-5 scale-75 text-primary-text opacity-0 transition-[opacity,scale] duration-200 ease-out group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
                />
              </button>
            </Tooltip>
          )}
        </div>

        <nav aria-label={t("nav.label")} className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden">
          <div className="relative flex flex-col">
            <span
              ref={indicatorRef}
              aria-hidden
              className="absolute inset-x-0 top-0 h-12 rounded-lg bg-primary-soft opacity-0 transition-[translate,opacity] duration-300 ease-in-out"
            />
            {navSections.filter((section) => items.some((item) => item.section === section)).map((section) => {
              const title = t(`nav.sections.${section}`);

              return (
                <div key={section} role="group" aria-label={title} className="flex flex-col gap-1">
                  {expanded ? (
                    <p className={cx("px-4 pb-1 pt-3 text-xs font-medium text-muted", labelEnter)}>{title}</p>
                  ) : (
                    <span aria-hidden className="mx-3 my-2 h-px bg-border" />
                  )}
                  {items.map(({ href, key, icon: Icon, section: itemSection }, index) => {
                    if (itemSection !== section) return null;

                    const active = index === activeIndex;
                    const label = t(`nav.${key}`);

                    return (
                      <Tooltip key={href} label={label} disabled={expanded} className="w-full shrink-0">
                        <Link
                          ref={(element) => {
                            linkRefs.current[index] = element;
                          }}
                          href={href}
                          aria-current={active ? "page" : undefined}
                          aria-label={label}
                          className={cx(
                            "relative flex h-12 items-center rounded-lg text-base transition-[background-color,color,transform] duration-150 ease-out active:scale-97",
                            active ? "font-semibold text-primary-text" : "text-foreground hover:bg-surface-muted",
                          )}
                        >
                          <span className="flex size-12 shrink-0 items-center justify-center">
                            <Icon
                              aria-hidden
                              strokeWidth={1.75}
                              className={cx("size-5", active ? "text-primary-text" : "text-muted")}
                            />
                          </span>
                          {expanded ? <span className={cx("truncate pr-4", labelEnter)}>{label}</span> : null}
                        </Link>
                      </Tooltip>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </nav>

        <div className="flex shrink-0 flex-col border-t border-border pt-2">
          {can({ permissions }, "business.manage") ? (
            <LogoDialog
              businessName={businessName}
              initials={businessInitials}
              logoUrl={businessLogoUrl}
              compact={!expanded}
            />
          ) : (
            <div className={cx("flex h-12 items-center gap-3", expanded ? "min-w-0 px-2" : "justify-center")}>
              <BusinessLogo name={businessName} initials={businessInitials} logoUrl={businessLogoUrl} />
              {expanded ? (
                <span className={cx("truncate text-sm font-semibold text-foreground", labelEnter)}>{businessName}</span>
              ) : null}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
