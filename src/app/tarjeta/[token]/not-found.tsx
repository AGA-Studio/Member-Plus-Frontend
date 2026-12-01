import { getTranslations } from "next-intl/server";
import { SystemMessage } from "@/components/ui/system-message";
import { MascotNotFound } from "@/features/mascot/mascot-not-found";

export default async function CardNotFound() {
  const t = await getTranslations("card.invalid");

  return (
    <SystemMessage media={<MascotNotFound />} title={t("title")} description={t("description")}>
      {null}
    </SystemMessage>
  );
}
