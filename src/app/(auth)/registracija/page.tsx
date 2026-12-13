import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RegisterForm } from "./register-form";

export async function generateMetadata() {
  const t = await getTranslations("Register");
  return { title: t("title") };
}

export default async function RegistracijaPage() {
  const t = await getTranslations("Register");
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl">{t("title")}</CardTitle>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </CardHeader>
        <CardContent>
          <RegisterForm />
          <p className="mt-4 text-center text-sm text-muted-foreground">
            {t("haveAccount")}{" "}
            <Link href="/prijava" className="underline underline-offset-4">
              {t("loginLink")}
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
