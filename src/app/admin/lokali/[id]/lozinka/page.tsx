import { notFound } from "next/navigation";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PageGuard } from "@/components/auth/page-guard";
import { EMPTY, ERROR_BOX, PAGE, PAGE_TITLE, TEXT_LINK } from "@/components/panel/ui";
import { createAdminClient } from "@/lib/supabase/admin";
import { resetOwnerPasswordAction } from "./actions";
import { ResetPasswordForm } from "./reset-password-form";
import { reportFailure } from "@/lib/report-failure";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <PageGuard area="admin">
      <Content params={params} />
    </PageGuard>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const t = await getTranslations("AdminResetPassword");
  const db = createAdminClient();
  const [venue, owner] = await Promise.all([
    db.from("venues").select("id, name").eq("id", id).maybeSingle(),
    db.from("profiles").select("username").eq("venue_id", id).eq("role", "owner").limit(1).maybeSingle(),
  ]);
  // F226: kvar baze nije „nema lokala“ ni „nema vlasnika“
  if (venue.error || owner.error) {
    reportFailure("admin password reset: load failed", venue.error ?? owner.error);
    return (
      <main className={`${PAGE} flex flex-1 flex-col gap-4`} data-area="admin-reset-password">
        <p role="alert" className={`${ERROR_BOX} text-destructive`} data-testid="admin-reset-password-error">{t("loadError")}</p>
      </main>
    );
  }
  if (!venue.data) notFound();
  return (
    <main className={`${PAGE} flex flex-1 flex-col gap-4`} data-area="admin-reset-password">
      <h1 className={`${PAGE_TITLE} [overflow-wrap:anywhere]`}>{t("title", { name: venue.data.name })}</h1>
      {owner.data ? (
        <>
          <p className="text-base text-muted-foreground" data-testid="owner-username">
            {t("owner", { username: owner.data.username })}
          </p>
          <ResetPasswordForm venueId={venue.data.id} venueName={venue.data.name} reset={resetOwnerPasswordAction} />
        </>
      ) : (
        <p className={EMPTY} data-testid="no-owner">{t("noOwnerEmpty")}</p>
      )}
      <Link className={`${TEXT_LINK} self-start`} href="/admin/lokali">
        {t("back")}
      </Link>
    </main>
  );
}
