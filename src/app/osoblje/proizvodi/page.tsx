import { getTranslations } from "next-intl/server";
import { PageGuard } from "@/components/auth/page-guard";

// Okvir taba; sadržaj dolazi u narednim funkcijama panela osoblja.
export default async function Page() {
  const t = await getTranslations("StaffNav");
  return (
    <PageGuard area="osoblje">
      <main className="flex flex-1 flex-col items-center justify-center gap-2 p-4 text-center" data-area="osoblje" data-page="products">
        <h1 className="text-xl font-semibold">{t("products")}</h1>
        <p className="text-muted-foreground">{t("emptyTab")}</p>
      </main>
    </PageGuard>
  );
}
