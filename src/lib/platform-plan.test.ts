import { describe, expect, it } from "vitest";
import { maximumPlatformUnitPriceCents, parseOptionalMonthlyPrice } from "./platform-plan";

describe("parseOptionalMonthlyPrice", () => {
  it("omits an empty agreed price", () => {
    expect(parseOptionalMonthlyPrice("  ")).toEqual({ ok: true, cents: undefined });
  });

  it.each([
    ["0", 0],
    ["199", 19_900],
    ["199.5", 19_950],
    ["1,000,000.00", maximumPlatformUnitPriceCents],
  ])("parses %s MXN as %i cents", (rawPrice, cents) => {
    expect(parseOptionalMonthlyPrice(rawPrice)).toEqual({ ok: true, cents });
  });

  it.each(["-1", "1.999", "1,00", "1000000.01", "MXN 199", "free"])(
    "rejects %s",
    (rawPrice) => {
      expect(parseOptionalMonthlyPrice(rawPrice)).toEqual({ ok: false });
    },
  );
});
