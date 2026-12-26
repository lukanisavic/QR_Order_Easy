import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import localFont from "next/font/local";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

// F210: Outfit kao mali lokalni podskup (fonts/README.md); nema zahtjeva ka Google-u.
// F198 (AS-119): bez preload-a, da font ne dijeli sporu vezu s LCP slikom (display: swap, rezervni font usklađenih mjera).
const outfit = localFont({
  src: "./fonts/outfit.woff2",
  variable: "--font-outfit",
  weight: "400 800",
  display: "swap",
  preload: false,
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
      className={`${outfit.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="theme-brand min-h-full flex flex-col"><NextIntlClientProvider>{children}<Toaster containerAriaLabel={tToast("notifications")} /></NextIntlClientProvider></body>
    </html>
  );
}
