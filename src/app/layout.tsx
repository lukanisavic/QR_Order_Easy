import type { Metadata } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext", "cyrillic"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const instant = false;

export const metadata: Metadata = {
  title: "QR Order Easy",
  description: "QR Order Easy",
};

export default async function RootLayout({ children }: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  const tToast = await getTranslations("Toaster");
  return (
    <html
      lang={locale}
      className={`${inter.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="theme-dark min-h-full flex flex-col"><NextIntlClientProvider>{children}<Toaster containerAriaLabel={tToast("notifications")} /></NextIntlClientProvider></body>
    </html>
  );
}
