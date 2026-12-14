/**
 * Gostov meni — otvara se skeniranjem QR koda.
 *
 * AS-087: Prikazuje meni lokala i naziv stola za validan token.
 * AS-094: Prikazuje „QR kod nije pronađen" za nepostojeći token.
 * AS-097: Radi u browseru bez instalacije i bez naloga (anon).
 * AS-047: Prikazuje „Poručivanje trenutno nije dostupno" za isključen lokal.
 * AS-092: Prikazuje „QR kod nije aktivan" za deaktiviran token.
 * AS-116: Sav tekst je na srpskom (gt() uvijek učitava sr.json).
 * AS-117: Nema prekidača jezika.
 */
import type { Metadata } from "next";
import { fetchGuestMenu } from "@/lib/guest/fetch";
import { gt } from "@/lib/guest/t";
import { formatPrice } from "@/lib/format/price";

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const state = await fetchGuestMenu(token);
  if (state.kind === "menu") {
    return { title: `${state.data.venue_name} — ${gt("pageTitle")}` };
  }
  return { title: gt("pageTitle") };
}

export default async function GuestMenuPage({ params }: Props) {
  const { token } = await params;
  const state = await fetchGuestMenu(token);

  // ── Error states ─────────────────────────────────────────────────────────

  if (state.kind === "not_found") {
    return (
      <main className="flex min-h-screen items-center justify-center p-6" data-testid="guest-not-found">
        <section className="max-w-sm text-center">
          <h1 className="mb-3 text-2xl font-bold">{gt("notFoundTitle")}</h1>
          <p className="text-muted-foreground">{gt("notFoundBody")}</p>
        </section>
      </main>
    );
  }

  if (state.kind === "inactive") {
    return (
      <main className="flex min-h-screen items-center justify-center p-6" data-testid="guest-inactive">
        <section className="max-w-sm text-center">
          <h1 className="mb-3 text-2xl font-bold">{gt("inactiveTitle")}</h1>
          <p className="text-muted-foreground">{gt("inactiveBody")}</p>
        </section>
      </main>
    );
  }

  if (state.kind === "disabled") {
    return (
      <main className="flex min-h-screen items-center justify-center p-6" data-testid="guest-disabled">
        <section className="max-w-sm text-center">
          <h1 className="mb-3 text-2xl font-bold">{gt("disabledTitle")}</h1>
          <p className="text-muted-foreground">{gt("disabledBody")}</p>
        </section>
      </main>
    );
  }

  // ── Menu state ───────────────────────────────────────────────────────────

  const { data } = state;
  const { categories, products } = data;

  return (
    <main className="mx-auto max-w-2xl px-4 pb-24 pt-6" data-testid="guest-menu">
      {/* Header */}
      <header className="mb-6">
        {data.venue_logo_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={data.venue_logo_url}
            alt={data.venue_name}
            className="mb-3 h-12 w-auto object-contain"
            data-testid="venue-logo"
          />
        )}
        <h1 className="text-2xl font-bold" data-testid="venue-name">
          {data.venue_name}
        </h1>
        <p className="text-sm text-muted-foreground" data-testid="table-name">
          {gt("tableLabel").replace("{name}", data.table_name)}
        </p>
      </header>

      {/* Empty menu */}
      {categories.length === 0 && (
        <p className="text-muted-foreground" data-testid="guest-empty-menu">
          {gt("emptyMenu")}
        </p>
      )}

      {/* Categories + Products */}
      {categories.map((cat) => {
        const catProducts = products.filter((p) => p.category_id === cat.id);
        if (catProducts.length === 0) return null;
        return (
          <section key={cat.id} className="mb-8" data-testid="guest-category" data-category-id={cat.id}>
            {cat.image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={cat.image_url}
                alt={cat.name}
                className="mb-3 h-32 w-full rounded-xl object-cover"
                data-testid="category-image"
              />
            )}
            <h2 className="mb-3 text-lg font-semibold" data-testid="category-name">
              {cat.name}
            </h2>
            <ul className="space-y-3">
              {catProducts.map((product) => (
                <li
                  key={product.id}
                  className="flex items-start justify-between gap-4 rounded-lg border p-3"
                  data-testid="guest-product"
                  data-product-id={product.id}
                >
                  <div className="flex-1">
                    <p className="font-medium" data-testid="product-name">
                      {product.name}
                    </p>
                    {product.description && (
                      <p className="mt-0.5 text-sm text-muted-foreground" data-testid="product-description">
                        {product.description}
                      </p>
                    )}
                    {product.is_unavailable && (
                      <span
                        className="mt-1 inline-block rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground"
                        data-testid="product-unavailable"
                      >
                        {gt("unavailable")}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 font-semibold" data-testid="product-price">
                    {formatPrice(product.price)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </main>
  );
}
