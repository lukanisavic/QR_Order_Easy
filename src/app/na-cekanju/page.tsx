import { getTranslations } from "next-intl/server";

// Privremeni prikaz; pun ekran „na čekanju“ dolazi u F014.
export default async function NaCekanjuPage() {
  const t = await getTranslations("Register");
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <h1 className="text-2xl font-semibold">{t("pendingTitle")}</h1>
    </main>
  );
}
