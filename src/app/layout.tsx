import type { Metadata } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import localFont from "next/font/local";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  // F198 (AS-119): subsets određuje samo šta se unaprijed učitava; ostali opsezi (latin-ext, ćirilica) rade na zahtjev
  subsets: ["latin"],
  // F198 (AS-119): bez preload-a, da 48 KB fonta ne dijeli sporu vezu s LCP slikom (display: swap, rezervni font istih mjera)
  preload: false,
});

// F198 (AS-119): čćšžđ iz malog lokalnog fajla (vidi fonts/README.md), pa se latin-ext (85 KB) ne preuzima za naš tekst.
// adjustFontFallback: false, jer bi rezervni font ispred Inter-a preuzeo sva ostala slova.
const interSr = localFont({
  src: "./fonts/inter-sr.woff2",
  variable: "--font-inter-sr",
  weight: "100 900",
  display: "swap",
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0106-0107, U+010C-010D, U+0110-0111, U+0160-0161, U+017D-017E" }],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

export const instant = false;

/** Opis stranice prati jezik (kolačić NEXT_LOCALE), isti tekst kao podnaslov početne strane. */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Landing");
  return { title: "QR Order Easy", description: t("subtitle") };
}

export default async function RootLayout({ children }: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  const tToast = await getTranslations("Toaster");
  return (
    <html
      lang={locale}
      className={`${inter.variable} ${interSr.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="theme-dark min-h-full flex flex-col"><NextIntlClientProvider>{children}<Toaster containerAriaLabel={tToast("notifications")} /></NextIntlClientProvider></body>
    </html>
  );
}
