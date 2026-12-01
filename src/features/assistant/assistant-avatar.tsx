import Image from "next/image";
import { mascotStill } from "@/lib/mascot";
import { cx } from "@/lib/cx";

export function AssistantAvatar({ className }: { className?: string }) {
  return (
    <Image
      unoptimized
      src={mascotStill}
      alt=""
      aria-hidden
      width={276}
      height={216}
      className={cx("h-auto", className)}
    />
  );
}
