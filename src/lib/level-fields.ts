import type { Tier } from "./domain";

export const levelFinishes = ["bronze", "silver", "gold", "onyx"] as const satisfies readonly Tier[];

export function isLevelFinish(value: string): value is Tier {
  return levelFinishes.some((finish) => finish === value);
}

export function normalizeLevelName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function getLevelNameIssue(value: string): "empty" | "tooLong" | null {
  const name = normalizeLevelName(value);

  if (!name) return "empty";
  if (name.length > 60) return "tooLong";

  return null;
}
