import { getTranslations } from "next-intl/server";
import { PageGuard } from "@/components/auth/page-guard";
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
    <main className="flex flex-1 flex-col items-center gap-4 p-4" data-area="admin-create-venue">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      <CreateVenueForm create={createVenueAction} />
      <a className="underline" href="/admin">
        {t("back")}
      </a>
    </main>
  );
}
