"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cx } from "@/lib/cx";
import { AnimatedNumber } from "./animated-number";
import { areaPath, linePath, lockedDays, niceCeiling, type Point } from "@/lib/dashboard";

export type AreaRange = 7 | 30 | 90;

export type AreaDatum = { key: string; revenueCents: number; count: number };

type AreaChartProps = {
  series: AreaDatum[];
  ranges: AreaRange[];
  initialRange: AreaRange;
  /** Days of history the plan shows. `null` or missing means no limit. */
  planDays?: number | null;
};

const height = 264;
const margin = { top: 16, right: 16, bottom: 30, left: 56 };
const tooltipWidth = 152;
const tooltipHeight = 58;
const tooltipGap = 14;
const gridLines = 4;
const wideTicks = 5;
const narrowTicks = 3;
const narrowWidth = 480;

const currencyOptions = { style: "currency", currency: "MXN", currencyDisplay: "narrowSymbol" } as const;

function parseKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);

  return new Date(year, month - 1, day);
}

export function AreaChart({ series, ranges, initialRange, planDays = null }: AreaChartProps) {
  const t = useTranslations("business.dashboard.chart");
  const format = useFormatter();
  const gradientId = useId();
  const hatchId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [range, setRange] = useState<AreaRange>(initialRange);
  const [hovered, setHovered] = useState<number | null>(null);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  const data = useMemo(() => series.slice(-range), [range, series]);
  const locked = useMemo(() => lockedDays(data.length, planDays), [data.length, planDays]);
  // The days outside the plan hold no data (the API clamps the summaries), so
  // they are cut from the line instead of being drawn as a run of zeroes.
  const visible = useMemo(() => data.slice(locked), [data, locked]);
  const total = useMemo(() => visible.reduce((sum, point) => sum + point.revenueCents, 0), [visible]);
  const count = useMemo(() => visible.reduce((sum, point) => sum + point.count, 0), [visible]);
  const max = niceCeiling(Math.max(...visible.map((point) => point.revenueCents), 0));
  const innerWidth = Math.max(width - margin.left - margin.right, 0);
  const innerHeight = height - margin.top - margin.bottom;
  const step = data.length > 1 ? innerWidth / (data.length - 1) : 0;

  const points = useMemo<Point[]>(
    () =>
      data.map((point, index) => ({
        x: margin.left + index * step,
        y: margin.top + innerHeight - (point.revenueCents / max) * innerHeight,
      })),
    [data, innerHeight, max, step],
  );
  const visiblePoints = useMemo(() => points.slice(locked), [points, locked]);

  const boundaryX = locked > 0 ? (points[locked]?.x ?? width - margin.right) - step / 2 : margin.left;
  const bandWidth = Math.max(boundaryX - margin.left, 0);
  const planLabel = planDays === null ? "" : t("lockedBand", { days: planDays });
  const chipWidth = Math.round(planLabel.length * 6.4) + 44;

  const baseline = margin.top + innerHeight;
  const hasData = visible.some((point) => point.revenueCents > 0);
  const tickIndexes = useMemo(() => {
    const shown = data.length - locked;
    if (shown <= 0) return [];
    const ticks = Math.min(width < narrowWidth ? narrowTicks : wideTicks, shown);

    // The labels describe the days with data: the locked band keeps the
    // boundary but not a calendar of days nobody can read.
    return Array.from(
      new Set(
        Array.from({ length: ticks }, (_, index) =>
          locked + Math.round((index * (shown - 1)) / Math.max(ticks - 1, 1)),
        ),
      ),
    );
  }, [data.length, locked, width]);

  function money(cents: number): string {
    return format.number(cents / 100, currencyOptions);
  }

  function axisMoney(cents: number): string {
    return format.number(cents / 100, { ...currencyOptions, notation: "compact", maximumFractionDigits: 1 });
  }

  function dayLabel(key: string, long = false): string {
    return format.dateTime(
      parseKey(key),
      long ? { weekday: "short", day: "numeric", month: "short" } : { day: "numeric", month: "short" },
    );
  }

  function handlePointerMove(event: PointerEvent<SVGRectElement>) {
    if (data.length === 0 || step === 0) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const index = Math.round((event.clientX - bounds.left) / step);
    setHovered(Math.min(Math.max(index, 0), data.length - 1));
  }

  function handleKeyDown(event: KeyboardEvent<SVGSVGElement>) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      setHovered((current) => Math.min((current ?? -1) + 1, data.length - 1));
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      setHovered((current) => Math.max((current ?? data.length) - 1, 0));
    } else if (event.key === "Escape") {
      setHovered(null);
    }
  }

  const active = hovered !== null ? data[hovered] : null;
  const activePoint = hovered !== null ? points[hovered] : null;
  let tooltipX = 0;
  let tooltipY = 0;
  if (activePoint) {
    tooltipX = Math.min(Math.max(activePoint.x - tooltipWidth / 2, margin.left), width - margin.right - tooltipWidth);
    tooltipY = activePoint.y - tooltipHeight - tooltipGap;
    if (tooltipY < 0) tooltipY = activePoint.y + tooltipGap;
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted">
            {locked > 0 ? t("totalLimited", { days: planDays ?? 0 }) : t("total")}
          </p>
          <p className="font-display text-display font-semibold tabular-nums text-foreground"><AnimatedNumber value={total} divisor={100} options={currencyOptions} />
          </p>
          <p className="text-sm text-muted">{t("purchases", { count })}</p>
        </div>
        <div
          role="radiogroup"
          aria-label={t("rangeGroup")}
          className="flex rounded-md bg-surface-muted p-1"
        >
          {ranges.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={range === option}
              onClick={() => {
                setRange(option);
                setHovered(null);
              }}
              className={cx(
                "h-9 rounded-sm px-3 text-sm font-medium transition-[background-color,color,box-shadow,transform] duration-150 ease-out active:scale-97",
                range === option ? "bg-surface text-foreground shadow-xs" : "text-muted hover:text-foreground",
              )}
            >
              {t(`ranges.${option}`)}
            </button>
          ))}
        </div>
      </div>

      <div ref={containerRef} className="w-full">
        {width > 0 ? (
          <svg
            role="img"
            aria-label={t("chart")}
            tabIndex={0}
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            onKeyDown={handleKeyDown}
            onBlur={() => setHovered(null)}
            className="block overflow-visible rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
          >
            <defs>
              <linearGradient id={gradientId} x1={0} x2={0} y1={0} y2={1} className="text-primary">
                <stop offset="0%" stopColor="currentColor" stopOpacity={0.28} />
                <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
              </linearGradient>
              <pattern id={hatchId} width={7} height={7} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1={0} y1={0} x2={0} y2={7} strokeWidth={1.4} className="stroke-border-strong" />
              </pattern>
            </defs>

            {Array.from({ length: gridLines + 1 }, (_, index) => {
              const value = (max / gridLines) * index;
              const y = margin.top + innerHeight - (index / gridLines) * innerHeight;

              return (
                <g key={index}>
                  <line
                    x1={margin.left}
                    x2={width - margin.right}
                    y1={y}
                    y2={y}
                    strokeDasharray={index === 0 ? undefined : "3 5"}
                    className={index === 0 ? "stroke-border-strong" : "stroke-border"}
                  />
                  <text x={margin.left - 10} y={y + 4} textAnchor="end" className="fill-muted text-xs tabular-nums">
                    {axisMoney(value)}
                  </text>
                </g>
              );
            })}

            {locked > 0 ? (
              <g aria-hidden>
                <rect x={margin.left} y={margin.top} width={bandWidth} height={innerHeight} className="fill-surface-muted" />
                <rect
                  x={margin.left}
                  y={margin.top}
                  width={bandWidth}
                  height={innerHeight}
                  fill={`url(#${hatchId})`}
                  opacity={0.6}
                />
                <line
                  x1={boundaryX}
                  x2={boundaryX}
                  y1={margin.top}
                  y2={baseline}
                  strokeDasharray="4 4"
                  className="stroke-border-strong"
                />
                {bandWidth >= chipWidth + 24 ? (
                  <g transform={`translate(${margin.left + 12} ${margin.top + 10})`}>
                    <rect width={chipWidth} height={26} rx={13} className="fill-surface stroke-border" />
                    <g transform="translate(14 6)">
                      <rect x={0} y={5} width={12} height={9} rx={2} fill="none" strokeWidth={1.8} className="stroke-muted" />
                      <path d="M3 5V3a3 3 0 0 1 6 0v2" fill="none" strokeWidth={1.8} strokeLinecap="round" className="stroke-muted" />
                    </g>
                    <text x={34} y={17.5} className="fill-foreground text-xs font-medium">
                      {planLabel}
                    </text>
                  </g>
                ) : (
                  <g transform={`translate(${margin.left + bandWidth / 2} ${margin.top + 12})`}>
                    <rect x={-9} y={0} width={18} height={13} rx={3} fill="none" strokeWidth={1.8} className="stroke-muted" />
                    <path d="M-4 0v-4a4 4 0 0 1 8 0v4" fill="none" strokeWidth={1.8} strokeLinecap="round" className="stroke-muted" />
                  </g>
                )}
              </g>
            ) : null}

            {tickIndexes.map((index) => (
              <text
                key={index}
                x={index === 0 && locked > 0 ? boundaryX : (points[index]?.x ?? 0)}
                y={height - 8}
                textAnchor={index === 0 || index === data.length - 1 ? (index === 0 ? "start" : "end") : "middle"}
                className="fill-muted text-xs"
              >
                {dayLabel(data[index].key)}
              </text>
            ))}

            <g key={range}>
              {hasData ? (
                <>
                  <path d={areaPath(visiblePoints, baseline)} fill={`url(#${gradientId})`} className="chart-fade" />
                  <path
                    d={linePath(visiblePoints)}
                    pathLength={1}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="chart-draw fill-none stroke-primary"
                  />
                </>
              ) : (
                <text
                  x={(visiblePoints[0]?.x ?? margin.left) + (width - margin.right - (visiblePoints[0]?.x ?? margin.left)) / 2}
                  y={margin.top + innerHeight / 2}
                  textAnchor="middle"
                  className="fill-muted text-base"
                >
                  {t("empty")}
                </text>
              )}
            </g>

            {active && activePoint ? (
              <g aria-hidden pointerEvents="none">
                <line
                  x1={activePoint.x}
                  x2={activePoint.x}
                  y1={margin.top}
                  y2={baseline}
                  strokeDasharray="3 4"
                  className="stroke-border-strong"
                />
                {hovered !== null && hovered < locked ? (
                  <g transform={`translate(${tooltipX} ${tooltipY})`}>
                    <rect width={tooltipWidth} height={44} rx={10} className="fill-surface stroke-border" />
                    <text x={12} y={18} className="fill-muted text-xs">
                      {dayLabel(active.key, true)}
                    </text>
                    <text x={12} y={34} className="fill-foreground text-sm font-semibold">
                      {t("lockedTooltip")}
                    </text>
                  </g>
                ) : (
                  <>
                    <circle cx={activePoint.x} cy={activePoint.y} r={5} strokeWidth={2.5} className="fill-surface stroke-primary" />
                    <g transform={`translate(${tooltipX} ${tooltipY})`}>
                      <rect width={tooltipWidth} height={tooltipHeight} rx={10} className="fill-ink-900 stroke-white/10" />
                      <text x={12} y={21} className="fill-ink-300 text-xs">
                        {dayLabel(active.key, true)}
                      </text>
                      <text x={12} y={41} className="fill-white text-sm font-semibold tabular-nums">
                        {money(active.revenueCents)}
                      </text>
                      <text x={tooltipWidth - 12} y={41} textAnchor="end" className="fill-ink-300 text-xs">
                        {t("tooltipPurchases", { count: active.count })}
                      </text>
                    </g>
                  </>
                )}
              </g>
            ) : null}

            <rect
              x={margin.left - step / 2}
              y={0}
              width={innerWidth + step}
              height={height}
              fill="transparent"
              onPointerMove={handlePointerMove}
              onPointerDown={handlePointerMove}
              onPointerLeave={() => setHovered(null)}
            />
          </svg>
        ) : (
          <div className="h-66" />
        )}
      </div>

      <table className="sr-only">
        <caption>{t("chart")}</caption>
        <tbody>
          {data.map((point, index) => (
            <tr key={point.key}>
              <th scope="row">{dayLabel(point.key, true)}</th>
              {index < locked ? (
                <td colSpan={2}>{t("lockedTooltip")}</td>
              ) : (
                <>
                  <td>{money(point.revenueCents)}</td>
                  <td>{t("tooltipPurchases", { count: point.count })}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
