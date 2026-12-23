import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageGuard } from "@/components/auth/page-guard";
import { ContactMessagesSection, ContactMessagesSkeleton } from "@/components/admin/contact-messages-section";
import { parsePage } from "@/lib/admin/contact-messages";

type SearchParams = Promise<{ page?: string | string[] }> | undefined;

// searchParams se čita tek unutar Suspense granice (inače prerender upozorenje o URL podacima).
async function MessagesFromQuery({ searchParams }: { searchParams: SearchParams }) {
  const page = parsePage((await searchParams)?.page);
  return <ContactMessagesSection page={page} />;
}

export default async function Page({ searchParams }: { searchParams?: SearchParams } = {}) {
  const t = await getTranslations("AdminMessages");
  return (
    <PageGuard area="admin">
      <main className="flex flex-1 flex-col items-center gap-4 p-4" data-area="admin">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <Suspense fallback={<ContactMessagesSkeleton />}>
          <MessagesFromQuery searchParams={searchParams} />
        </Suspense>
      </main>
    </PageGuard>
  );
}
