import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { NalogContent } from "./content";

export async function generateMetadata() {
  const t = await getTranslations("Account");
  return { title: t("title") };
}

/** Zajednički nalog za sve uloge (vlasnik, osoblje, superadmin). Stanje se čita pri svakom zahtjevu, unutar Suspense granice. */
export default function NalogPage() {
  return (
    <Suspense fallback={null}>
      <NalogContent />
    </Suspense>
  );
}
