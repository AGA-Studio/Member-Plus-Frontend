import { cx } from "@/lib/cx";
import { AssistantMark } from "./assistant-mark";

const sizes = {
  sm: { orb: "size-9 ring-2", mark: "size-4" },
  md: { orb: "size-11 ring-4", mark: "size-5" },
  lg: { orb: "size-20 ring-8", mark: "size-9" },
};

type AssistantOrbProps = {
  size?: keyof typeof sizes;
  className?: string;
};

export function AssistantOrb({ size = "md", className }: AssistantOrbProps) {
  return (
    <span aria-hidden className={cx("flex shrink-0", className)}>
      <span
        className={cx(
          "flex items-center justify-center rounded-full bg-primary-soft text-primary-text shadow-md ring-primary/20",
          sizes[size].orb,
        )}
      >
        <AssistantMark className={sizes[size].mark} />
      </span>
    </span>
  );
}
