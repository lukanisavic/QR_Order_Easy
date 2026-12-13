import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { NaCekanjuContent } from "./content";

export async function generateMetadata() {
  const t = await getTranslations("Pending");
  return { title: t("pendingTitle") };
}

/** Stanje se čita pri svakom zahtjevu, unutar Suspense granice. */
export default function NaCekanjuPage() {
  return (
    <Suspense fallback={null}>
      <NaCekanjuContent />
    </Suspense>
  );
}
