export type DailyPoint = {
  key: string;
  date: Date;
  revenueCents: number;
  count: number;
};

export type WeekdayPoint = {
  weekday: number;
  revenueCents: number;
  count: number;
};

export type Spender = {
  memberCode: string;
  memberName: string;
  totalCents: number;
  count: number;
};

const dayInMilliseconds = 24 * 60 * 60 * 1000;

export function dateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${date.getFullYear()}-${month}-${day}`;
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function emptySeries(
  days: number,
  now: Date,
): { series: DailyPoint[]; byKey: Map<string, DailyPoint> } {
  const last = startOfDay(now);
  const series: DailyPoint[] = [];
  const byKey = new Map<string, DailyPoint>();

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = addDays(last, -offset);
    const point: DailyPoint = { key: dateKey(date), date, revenueCents: 0, count: 0 };
    series.push(point);
    byKey.set(point.key, point);
  }

  return { series, byKey };
}

export function buildDailySeries(
  purchases: Array<{ createdAt: string; totalCents: number }>,
  days: number,
  now: Date,
): DailyPoint[] {
  const { series, byKey } = emptySeries(days, now);

  for (const purchase of purchases) {
    const point = byKey.get(dateKey(new Date(purchase.createdAt)));
    if (!point) continue;
    point.revenueCents += purchase.totalCents;
    point.count += 1;
  }

  return series;
}

export type DailyTotal = {
  /** `YYYY-MM-DD` in UTC, as the movement summary returns it. */
  date: string;
  collectedCents: number;
  count: number;
};

/**
 * The same series as `buildDailySeries`, from the summary's daily totals.
 *
 * The dashboard used to draw 90 days out of one page of 500 rows; with a few
 * thousand purchases that page covered less than a day, so every earlier day
 * looked empty.
 */
export function seriesFromDaily(daily: DailyTotal[], days: number, now: Date): DailyPoint[] {
  const { series, byKey } = emptySeries(days, now);

  for (const day of daily) {
    const point = byKey.get(day.date.slice(0, 10));
    if (!point) continue;
    point.revenueCents += day.collectedCents;
    point.count += day.count;
  }

  return series;
}

export function sumSeries(series: DailyPoint[]): { revenueCents: number; count: number } {
  return series.reduce(
    (total, point) => ({ revenueCents: total.revenueCents + point.revenueCents, count: total.count + point.count }),
    { revenueCents: 0, count: 0 },
  );
}

/**
 * How many leading days of a series fall outside the plan's history.
 *
 * The API clamps the movement list, the export and the summaries to
 * `history_days` (`plan_service.history_since()`), so those days arrive empty
 * and would read as "no sales". The window is a rolling one (N×24 h), which
 * makes the day on the boundary a partial day: it counts as locked so the
 * chart never draws a half day as if it were complete.
 */
export function lockedDays(count: number, planDays: number | null | undefined): number {
  if (planDays === null || planDays === undefined) return 0;

  return Math.min(Math.max(count - planDays, 0), count);
}

export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;

  return ((current - previous) / previous) * 100;
}

export function averageTicket(revenueCents: number, count: number): number {
  return count === 0 ? 0 : Math.round(revenueCents / count);
}

export function carryForward(values: number[], hasValue: boolean[]): number[] {
  let last = 0;

  return values.map((value, index) => {
    if (hasValue[index]) last = value;
    return last;
  });
}

export function weekdayTotalsFromSeries(series: DailyPoint[]): WeekdayPoint[] {
  const totals = emptyWeekdays();

  for (const point of series) {
    if (point.count === 0 && point.revenueCents === 0) continue;
    const slot = totals.find((total) => total.weekday === point.date.getDay());
    if (!slot) continue;
    slot.revenueCents += point.revenueCents;
    slot.count += point.count;
  }

  return totals;
}

export function emptyWeekdays(): WeekdayPoint[] {
  return Array.from({ length: 7 }, (_, index) => ({
    weekday: (index + 1) % 7,
    revenueCents: 0,
    count: 0,
  }));
}

export function countIssuedBetween(issuedAt: string[], from: Date, to: Date): number {
  return issuedAt.filter((iso) => {
    const time = new Date(iso).getTime();
    return time >= from.getTime() && time < to.getTime();
  }).length;
}

export function dailyIssued(issuedAt: string[], days: number, now: Date): number[] {
  const series = buildDailySeries(
    issuedAt.map((createdAt) => ({ createdAt, totalCents: 0 })),
    days,
    now,
  );

  return series.map((point) => point.count);
}

export function niceCeiling(value: number): number {
  if (value <= 0) return 1;

  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;

  return step * magnitude;
}

export type Point = { x: number; y: number };

export function linePath(points: Point[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M${points[0].x} ${points[0].y}`;

  const slopes: number[] = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const run = points[index + 1].x - points[index].x || 1;
    slopes.push((points[index + 1].y - points[index].y) / run);
  }

  const tangents = points.map((_, index) => {
    if (index === 0) return slopes[0];
    if (index === points.length - 1) return slopes[slopes.length - 1];
    if (slopes[index - 1] * slopes[index] <= 0) return 0;

    return (slopes[index - 1] + slopes[index]) / 2;
  });

  let path = `M${round(points[0].x)} ${round(points[0].y)}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const current = points[index];
    const next = points[index + 1];
    const reach = (next.x - current.x) / 3;
    path += ` C${round(current.x + reach)} ${round(current.y + tangents[index] * reach)} ${round(next.x - reach)} ${round(next.y - tangents[index + 1] * reach)} ${round(next.x)} ${round(next.y)}`;
  }

  return path;
}

export function areaPath(points: Point[], baseline: number): string {
  if (points.length === 0) return "";

  const first = points[0];
  const last = points[points.length - 1];

  return `${linePath(points)} L${round(last.x)} ${baseline} L${round(first.x)} ${baseline} Z`;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export function daysBetween(from: Date, to: Date): number {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / dayInMilliseconds);
}
