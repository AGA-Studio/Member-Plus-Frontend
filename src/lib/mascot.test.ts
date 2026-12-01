import { describe, expect, it } from "vitest";
import { clipOnAttention, mascotClips, mascotStill, nextClip, sleepAfterMs, type MascotClip } from "./mascot";

describe("mascot assets", () => {
  it("defines every clip with its playback metadata", () => {
    expect(mascotClips).toEqual({
      idle: { src: "/mascot/idle.webp", duration: 3000, loops: true },
      wave: { src: "/mascot/wave.webp", duration: 2000, loops: false },
      talk: { src: "/mascot/talk.webp", duration: 2000, loops: true },
      think: { src: "/mascot/think.webp", duration: 3000, loops: true },
      celebrate: { src: "/mascot/celebrate.webp", duration: 2000, loops: false },
      search: { src: "/mascot/search.webp", duration: 4000, loops: true },
      sleepIn: { src: "/mascot/sleep-in.webp", duration: 1292, loops: false },
      sleep: { src: "/mascot/sleep.webp", duration: 1792, loops: true },
      wake: { src: "/mascot/wake.webp", duration: 792, loops: false },
    });
    expect(mascotStill).toBe("/mascot/still.webp");
    expect(sleepAfterMs).toBe(600_000);
  });
});

describe("nextClip", () => {
  it.each([
    ["sleepIn", "sleep"],
    ["sleep", "sleep"],
    ["wake", "wave"],
  ] as const)("moves %s to %s before checking ignored time", (current, expected) => {
    expect(nextClip(current, sleepAfterMs, 0)).toBe(expected);
  });

  it("starts sleeping at the exact ten minute boundary", () => {
    expect(nextClip("idle", sleepAfterMs - 1, 0)).toBe("idle");
    expect(nextClip("idle", sleepAfterMs, 0)).toBe("sleepIn");
    expect(nextClip("wave", sleepAfterMs, 0)).toBe("sleepIn");
  });

  it.each(["wave", "talk", "think", "celebrate", "search"] as const)(
    "returns %s to idle before making a weighted pick",
    (current) => {
      expect(nextClip(current, 0, 0.99)).toBe("idle");
    },
  );

  it.each([
    [0, "idle"],
    [8 / 12 - 0.000_000_001, "idle"],
    [8 / 12, "wave"],
    [9 / 12 - 0.000_000_001, "wave"],
    [9 / 12, "think"],
    [10 / 12 - 0.000_000_001, "think"],
    [10 / 12, "search"],
    [11 / 12 - 0.000_000_001, "search"],
    [11 / 12, "celebrate"],
    [1 - Number.EPSILON, "celebrate"],
  ] as const)("maps roll %d to %s", (roll, expected) => {
    expect(nextClip("idle", 0, roll)).toBe(expected);
  });
});

describe("clipOnAttention", () => {
  it.each(["sleepIn", "sleep"] as const)("wakes from %s", (current) => {
    expect(clipOnAttention(current)).toBe("wake");
  });

  it.each(["idle", "wave", "talk", "think", "celebrate", "search", "wake"] as MascotClip[])(
    "does not interrupt %s",
    (current) => {
      expect(clipOnAttention(current)).toBeNull();
    },
  );
});
