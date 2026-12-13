import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { IskljucenContent } from "./content";

export async function generateMetadata() {
  const t = await getTranslations("Disabled");
  return { title: t("title") };
}

/** Stanje se čita pri svakom zahtjevu, unutar Suspense granice. */
export default function IskljucenPage() {
  return (
    <Suspense fallback={null}>
      <IskljucenContent />
    </Suspense>
  );
}
