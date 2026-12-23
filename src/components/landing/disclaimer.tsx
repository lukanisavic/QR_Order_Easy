import { getTranslations } from "next-intl/server";

export async function Disclaimer() {
  const t = await getTranslations("Landing");
  return (
    <section
      id="disclaimer"
      aria-labelledby="disclaimer-title"
      className="flex justify-center px-4 py-12 sm:px-8"
    >
      <div className="w-full max-w-3xl rounded-lg border bg-muted/40 p-5">
        <h2 id="disclaimer-title" className="font-semibold">
          {t("disclaimer.title")}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">{t("disclaimer.text")}</p>
      </div>
    </section>
  );
}
