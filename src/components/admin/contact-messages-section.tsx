import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { changeContactMessageAction } from "@/app/admin/poruke/actions";
import { ContactMessageActions } from "@/components/admin/contact-message-actions";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { CONTACT_COLUMNS, pageRange, totalPages, type ContactMessageRow } from "@/lib/admin/contact-messages";
import { requireRole } from "@/lib/auth/venue-access.server";
import { createClient } from "@/lib/supabase/server";

export function ContactMessagesSkeleton() {
  return (
    <div className="flex w-full flex-col gap-3" data-testid="messages-skeleton">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-24 w-full" />
      ))}
    </div>
  );
}

export async function ContactMessagesSection({ page }: { page: number }) {
  await requireRole("admin");
  const [t, locale, supabase] = await Promise.all([getTranslations("AdminMessages"), getLocale(), createClient()]);
  const { from, to } = pageRange(page);
  // Najnovije prvo; id je tie-break da stranice ostanu stabilne. Stranicenje (ne jedan veliki upit) zbog limita od 1000 redova.
  const { data, error, count } = await supabase
    .from("contact_messages")
    .select(CONTACT_COLUMNS, { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to);
  if (error) {
    Sentry.captureException(error);
    return (
      <p role="alert" data-testid="messages-error">
        {t("error")}
      </p>
    );
  }
  const rows = (data ?? []) as ContactMessageRow[];
  const total = count ?? rows.length;
  const pages = totalPages(total);
  if (rows.length === 0) {
    return (
      <p data-testid="messages-empty">{t("empty")}</p>
    );
  }
  return (
    <section aria-labelledby="messages-heading" className="flex w-full max-w-3xl flex-col gap-3" data-testid="messages-list">
      <h2 id="messages-heading" className="text-lg font-semibold">
        {t("heading")} ({total})
      </h2>
      <ul className="flex flex-col gap-3">
        {rows.map((m) => (
          <li key={m.id} className="flex flex-col gap-2 rounded-md border p-3" data-testid="message-item" data-read={m.read_at ? "true" : "false"}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium" data-testid="message-name">{m.name}</span>
              <span className="flex items-center gap-2 text-sm">
                {m.read_at ? <Badge variant="outline">{t("read")}</Badge> : <Badge data-testid="message-unread">{t("unread")}</Badge>}
                <time dateTime={m.created_at}>{new Date(m.created_at).toLocaleString(locale, { timeZone: "Europe/Podgorica" })}</time>
              </span>
            </div>
            {m.venue_name && <p className="text-sm text-muted-foreground" data-testid="message-venue">{m.venue_name}</p>}
            <p className="text-sm" data-testid="message-contact">{m.email ?? m.phone}</p>
            <p className="whitespace-pre-wrap break-words" data-testid="message-body">{m.message}</p>
            <ContactMessageActions id={m.id} isRead={Boolean(m.read_at)} change={changeContactMessageAction} />
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <nav aria-label={t("pagination")} className="flex items-center justify-between" data-testid="messages-pagination">
          {page > 1 ? (
            <Link className="underline" href={`/admin/poruke?page=${page - 1}`}>{t("prev")}</Link>
          ) : <span />}
          <span>{t("pageOf", { page, pages })}</span>
          {page < pages ? (
            <Link className="underline" href={`/admin/poruke?page=${page + 1}`}>{t("next")}</Link>
          ) : <span />}
        </nav>
      )}
    </section>
  );
}
