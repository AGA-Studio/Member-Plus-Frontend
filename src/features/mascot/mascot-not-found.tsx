import { getTranslations } from "next-intl/server";

export async function MascotNotFound() {
  const t = await getTranslations("system");

  return (
    <div className="flex flex-col items-center">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcSet="/mascot/not-found-still.webp" />
        <img
          src="/mascot/not-found.webp"
          alt=""
          aria-hidden
          width={328}
          height={256}
          className="h-auto w-64 sm:w-72"
        />
      </picture>
      <span className="-mt-4 font-display text-display font-bold text-primary-text tabular-nums">
        {t("notFoundCode")}
      </span>
    </div>
  );
}
