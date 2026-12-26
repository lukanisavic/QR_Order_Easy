/**
 * Gostov meni — otvara se skeniranjem QR koda.
 *
 * AS-087: Prikazuje meni lokala i naziv stola za validan token.
 * AS-094: Prikazuje „QR kod nije pronađen" za nepostojeći token.
 * AS-097: Radi u browseru bez instalacije i bez naloga (anon).
 * AS-047: Prikazuje „Poručivanje trenutno nije dostupno" za isključen lokal.
 * AS-092: Prikazuje „QR kod nije aktivan" za deaktiviran token.
 * AS-098: Prikazuje logo i glavnu boju lokala (GuestHeader + --brand-color).
 * AS-199/AS-200/AS-203: grupe Piće/Hrana i donja traka (GuestMenuCart).
 * AS-116: Sav tekst je na srpskom (gt() uvijek učitava sr.json).
 * AS-117: Nema prekidača jezika.
 * AS-114/AS-115: Dugmad „Pozovi konobara“ i „Želim da platim“.
 */
import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { fetchGuestMenu } from "@/lib/guest/fetch";
import { gt } from "@/lib/guest/t";
import { GuestHeader } from "@/components/guest/header";
import { GuestMenuCart } from "@/components/guest/cart/guest-menu-cart";
import { GuestLoadError } from "@/components/guest/load-error";
import { GuestNotice } from "@/components/guest/notice";
import { buildBrandStyle } from "@/lib/guest/branding";

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await connection();
  const { token } = await params;
  const state = await fetchGuestMenu(token);
  if (state.kind === "menu") {
    return { title: `${state.data.venue_name} — ${gt("pageTitle")}` };
  }
  return { title: gt("pageTitle") };
}

/**
 * F155: meni se čita pri svakom zahtjevu (baza, ne keš), pa ide unutar Suspense granice sa connection();
 * bez toga Next dev prijavljuje „encountered uncached data during prerendering“ za /m/[token].
 */
export default function GuestMenuPage({ params }: Props) {
  return (
    <Suspense fallback={null}>
      <GuestMenuContent params={params} />
    </Suspense>
  );
}

async function GuestMenuContent({ params }: Props) {
  await connection();
  const { token } = await params;
  const state = await fetchGuestMenu(token);

  // ── Error states ─────────────────────────────────────────────────────────

  if (state.kind === "error") {
    return <GuestLoadError />;
  }

  if (state.kind === "not_found") {
    return (
      <GuestNotice testId="guest-not-found" title={gt("notFoundTitle")}>
        <p>{gt("notFoundBody")}</p>
      </GuestNotice>
    );
  }

  if (state.kind === "inactive") {
    return (
      <GuestNotice testId="guest-inactive" title={gt("inactiveTitle")}>
        <p>{gt("inactiveBody")}</p>
      </GuestNotice>
    );
  }

  if (state.kind === "disabled") {
    return (
      <GuestNotice testId="guest-disabled" title={gt("disabledTitle")}>
        <p>{gt("disabledBody")}</p>
      </GuestNotice>
    );
  }

  // ── Menu state ───────────────────────────────────────────────────────────

  const { data } = state;
  const { categories, products } = data;

  return (
    <main
      // w-full (F198, AS-119): u flex koloni mx-auto daje širinu po sadržaju, pa se meni širi kako slike stižu i kasnija slika postaje novi LCP
      className="mx-auto w-full max-w-xl px-5 pb-[calc(var(--guest-nav)+24px)] pt-[22px]"
      data-testid="guest-menu"
      style={buildBrandStyle(data.venue_brand_color)}
    >
      {/* Meni, korpa, moje porudžbine, konobar, plaćanje i donja traka — AS-099, AS-101, AS-114, AS-115, AS-203 */}
      <GuestMenuCart
        token={token}
        tableId={data.table_id}
        tableName={data.table_name}
        categories={categories}
        products={products}
        firstGroup={data.venue_first_menu_group}
        header={<GuestHeader venueName={data.venue_name} tableName={data.table_name} logoUrl={data.venue_logo_url} />}
      />
    </main>
  );
}
