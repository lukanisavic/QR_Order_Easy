import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { safeNext } from "@/lib/auth/login";
import { LoginForm } from "./login-form";

export async function generateMetadata() {
  const t = await getTranslations("Login");
  return { title: t("title") };
}

export default async function PrijavaPage({ searchParams }: { searchParams: Promise<{ next?: string | string[]; registered?: string | string[] }> }) {
  const t = await getTranslations("Login");
  const sp = await searchParams;
  const raw = Array.isArray(sp.next) ? sp.next[0] : sp.next;
  const registered = (Array.isArray(sp.registered) ? sp.registered[0] : sp.registered) === "1";
  const next = raw ? safeNext(raw) : undefined;
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl">{t("title")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {registered && (
            <p role="status" className="text-sm text-muted-foreground">
              {t("registeredNotice")}
            </p>
          )}
          <LoginForm next={next} />
          <p className="text-center text-sm text-muted-foreground">
            {t("noAccount")}{" "}
            <Link href="/registracija" className="underline underline-offset-4">
              {t("registerLink")}
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
