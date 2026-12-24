import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { OdbijenContent } from "./content";

export async function generateMetadata() {
  const t = await getTranslations("Rejected");
  return { title: t("title") };
}

/** Stanje se čita pri svakom zahtjevu, unutar Suspense granice. */
export default function OdbijenPage() {
  return (
    <Suspense fallback={null}>
      <OdbijenContent />
    </Suspense>
  );
}
