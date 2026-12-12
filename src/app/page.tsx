import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { LocaleSwitcher } from "@/components/locale-switcher";

export default async function Home() {
  const t = await getTranslations("Landing");
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-3xl font-semibold">{t("title")}</h1>
      <Button size="lg">{t("cta")}</Button>
      <LocaleSwitcher />
    </main>
  );
}
