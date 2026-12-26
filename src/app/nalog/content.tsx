import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { OwnerFrame } from "@/components/panel/owner-frame";
import { StaffFrame } from "@/components/staff/staff-frame";
import { CARD, PAGE, PAGE_TITLE } from "@/components/staff/ui";
import { homeFor } from "@/lib/auth/roles";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { fetchStaffIdentity } from "@/lib/staff/identity";
import { PasswordForm } from "./password-form";

export async function NalogContent() {
  await connection();
  const t = await getTranslations("Account");
  const access = await getVenueAccess();
  if (access.kind !== "superadmin" && access.kind !== "allowed") redirect(homeFor(access));
  const back = (
    <a className="inline-flex min-h-11 items-center self-start text-base underline" href={homeFor(access)}>
      {t("back")}
    </a>
  );
  // F218/F219: osoblje i vlasnik vide nalog u svom okviru; superadmin prelazi na novi izgled u F220.
  if (access.kind === "allowed") {
    const staff = access.role === "staff";
    const identity = await fetchStaffIdentity();
    const content = (
        <main className="flex flex-1 flex-col" data-page="nalog">
          <section className={`${PAGE} flex max-w-lg flex-col gap-4`}>
            <h1 className={PAGE_TITLE}>{t("title")}</h1>
            {staff && identity && (
              <p className="text-base md:hidden">
                <span className="font-semibold">{identity.username}</span>
                {identity.venueName && <span className="text-muted-foreground"> · {identity.venueName}</span>}
              </p>
            )}
            <div className={`${CARD} flex flex-col gap-4 p-5`}>
              <h2 className="text-lg font-bold">{t("subtitle")}</h2>
              <PasswordForm />
            </div>
            {back}
          </section>
        </main>
    );
    return staff ? <StaffFrame identity={identity}>{content}</StaffFrame> : OwnerFrame({ venueId: access.venueId, children: content });
  }
  return (
    <main className="flex flex-1 items-center justify-center p-4" data-page="nalog">
      <section className="flex w-full max-w-sm flex-col gap-4">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <h2 className="text-muted-foreground">{t("subtitle")}</h2>
        <PasswordForm />
        {back}
      </section>
    </main>
  );
}
