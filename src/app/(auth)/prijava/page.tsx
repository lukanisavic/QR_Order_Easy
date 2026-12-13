import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PrijavaContent } from "./content";

export async function generateMetadata() {
  const t = await getTranslations("Login");
  return { title: t("title") };
}

/** Query se čita unutar Suspense granice da prerender ne prijavljuje pristup URL podacima. */
export default function PrijavaPage(props: React.ComponentProps<typeof PrijavaContent>) {
  return (
    <Suspense fallback={null}>
      <PrijavaContent {...props} />
    </Suspense>
  );
}
