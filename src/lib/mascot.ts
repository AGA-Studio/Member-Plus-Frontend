export type MascotClip =
  | "idle"
  | "wave"
  | "talk"
  | "think"
  | "celebrate"
  | "search"
  | "sleepIn"
  | "sleep"
  | "wake";

export const mascotClips: Record<MascotClip, { src: string; duration: number; loops: boolean }> = {
  idle: { src: "/mascot/idle.webp", duration: 3000, loops: true },
  wave: { src: "/mascot/wave.webp", duration: 2000, loops: false },
  talk: { src: "/mascot/talk.webp", duration: 2000, loops: true },
  think: { src: "/mascot/think.webp", duration: 3000, loops: true },
  celebrate: { src: "/mascot/celebrate.webp", duration: 2000, loops: false },
  search: { src: "/mascot/search.webp", duration: 4000, loops: true },
  sleepIn: { src: "/mascot/sleep-in.webp", duration: 1292, loops: false },
  sleep: { src: "/mascot/sleep.webp", duration: 1792, loops: true },
  wake: { src: "/mascot/wake.webp", duration: 792, loops: false },
};

export const mascotStill = "/mascot/still.webp";

export const sleepAfterMs = 10 * 60 * 1000;

export function nextClip(current: MascotClip, ignoredFor: number, roll: number): MascotClip {
  if (current === "sleepIn") {
    return "sleep";
  }

  if (current === "sleep") {
    return "sleep";
  }

  if (current === "wake") {
    return "wave";
  }

  if (ignoredFor >= sleepAfterMs) {
    return "sleepIn";
  }

  if (current !== "idle") {
    return "idle";
  }

  const weightedRoll = roll * 12;

  if (weightedRoll < 8) {
    return "idle";
  }

  if (weightedRoll < 9) {
    return "wave";
  }

  if (weightedRoll < 10) {
    return "think";
  }

  if (weightedRoll < 11) {
    return "search";
  }

  return "celebrate";
}

export function clipOnAttention(current: MascotClip): MascotClip | null {
  return current === "sleepIn" || current === "sleep" ? "wake" : null;
}
