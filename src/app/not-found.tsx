import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonStyles } from "@/components/ui/button";
import { SystemMessage } from "@/components/ui/system-message";
import { MascotNotFound } from "@/features/mascot/mascot-not-found";

export default async function NotFound() {
  const t = await getTranslations("system.notFound");

  return (
    <SystemMessage media={<MascotNotFound />} title={t("title")} description={t("description")}>
      <Link href="/" className={buttonStyles({ size: "md" })}>
        {t("home")}
      </Link>
    </SystemMessage>
  );
}
