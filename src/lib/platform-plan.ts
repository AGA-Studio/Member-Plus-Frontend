import { parseAmountToCents } from "./format";

export const maximumPlatformUnitPriceCents = 100_000_000;

export type OptionalMonthlyPriceResult =
  | { ok: true; cents: number | undefined }
  | { ok: false };

export function parseOptionalMonthlyPrice(rawPrice: string): OptionalMonthlyPriceResult {
  const trimmed = rawPrice.trim();
  if (trimmed === "") return { ok: true, cents: undefined };
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(trimmed)) return { ok: false };

  const cents = parseAmountToCents(trimmed);
  if (!Number.isSafeInteger(cents) || cents < 0 || cents > maximumPlatformUnitPriceCents) {
    return { ok: false };
  }

  return { ok: true, cents };
}
