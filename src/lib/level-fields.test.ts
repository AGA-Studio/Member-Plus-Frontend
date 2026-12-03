import { describe, expect, it } from "vitest";
import { getLevelNameIssue, isLevelFinish, normalizeLevelName } from "./level-fields";

describe("normalizeLevelName", () => {
  it("trims and collapses whitespace", () => {
    expect(normalizeLevelName("  Nivel   Preferente\nPlus  ")).toBe("Nivel Preferente Plus");
  });

  it("keeps names at the 60 character boundary", () => {
    expect(normalizeLevelName("A".repeat(60))).toHaveLength(60);
  });
});

describe("getLevelNameIssue", () => {
  it("rejects empty names after normalization", () => {
    expect(getLevelNameIssue("   ")).toBe("empty");
  });

  it("accepts 60 characters and rejects 61", () => {
    expect(getLevelNameIssue("A".repeat(60))).toBeNull();
    expect(getLevelNameIssue("A".repeat(61))).toBe("tooLong");
  });
});

describe("isLevelFinish", () => {
  it.each(["bronze", "silver", "gold", "onyx"])("accepts %s", (finish) => {
    expect(isLevelFinish(finish)).toBe(true);
  });

  it("rejects unsupported finishes", () => {
    expect(isLevelFinish("platinum")).toBe(false);
  });
});
