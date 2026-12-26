import { getTranslations } from "next-intl/server";
import { PageGuard } from "@/components/auth/page-guard";
import { PAGE, PAGE_TITLE, TEXT_LINK } from "@/components/panel/ui";
import { createVenueAction } from "./actions";
import { CreateVenueForm } from "./create-venue-form";

export default function Page() {
  return (
    <PageGuard area="admin">
      <Content />
    </PageGuard>
  );
}

async function Content() {
  const t = await getTranslations("AdminCreateVenue");
  return (
    <main className={`${PAGE} flex flex-1 flex-col gap-4`} data-area="admin-create-venue">
      <h1 className={PAGE_TITLE}>{t("title")}</h1>
      <p className="text-base text-muted-foreground">{t("subtitle")}</p>
      <CreateVenueForm create={createVenueAction} />
      <a className={`${TEXT_LINK} self-start`} href="/admin">
        {t("back")}
      </a>
    </main>
  );
}
