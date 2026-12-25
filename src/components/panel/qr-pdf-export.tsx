"use client";

import * as Sentry from "@sentry/nextjs";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { loadVenueLogo } from "@/lib/qr/logo";
import { buildQrPdf, DEFAULT_CARD_TEXT, parseCardText, qrPdfFileName, type CardTextError, type PdfTable } from "@/lib/qr/pdf";
import { menuUrl } from "@/lib/qr/token";

export type PdfTableItem = { name: string; token: string };

export function QrPdfExport({ tables, logoUrl, venueName = "" }: { tables: PdfTableItem[]; logoUrl: string | null; venueName?: string }) {
  const t = useTranslations("PanelQrPdf");
  const [text, setText] = useState(DEFAULT_CARD_TEXT);
  const [error, setError] = useState<CardTextError | "generic" | null>(null);
  const [busy, setBusy] = useState(false);
  const [logoMissing, setLogoMissing] = useState(false);

  if (tables.length === 0) {
    return (
      <p className="mt-6 text-sm text-muted-foreground" data-testid="qr-pdf-empty">
        {t("empty")}
      </p>
    );
  }

  async function download() {
    const p = parseCardText(text);
    if (!p.ok) {
      setError(p.error);
      return;
    }
    setError(null);
    setLogoMissing(false);
    setBusy(true);
    try {
      const fr = await fetch("/fonts/NotoSans-Regular.ttf");
      if (!fr.ok) throw new Error("font");
      const items: PdfTable[] = tables.map((x) => ({ name: x.name, url: menuUrl(x.token, venueName), isActive: true }));
      // AS-185: PDF se uvijek pravi, ali vlasnik mora saznati da logo nije ušao na kartice; greška ide u Sentry.
      let logoFailed = false;
      const onFail = (reason: string) => {
        logoFailed = true;
        Sentry.captureMessage(`QR PDF: logo nije ugrađen (${reason})`, "warning");
      };
      const logo = await loadVenueLogo(logoUrl, { onFail });
      const bytes = await buildQrPdf({ tables: items, text: p.data, fontBytes: new Uint8Array(await fr.arrayBuffer()), logo, onLogoFailed: () => onFail("embed") });
      setLogoMissing(logoFailed);
      const href = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = href;
      a.download = qrPdfFileName();
      document.body.appendChild(a);
      a.click();
      a.remove();
      // Odloženo: neki preglednici još čitaju blob nakon click(); trenutni revoke može prekinuti preuzimanje.
      setTimeout(() => URL.revokeObjectURL(href), 60_000);
    } catch {
      setError("generic");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-6 flex flex-col gap-2" data-testid="qr-pdf-export">
      <h2 className="text-lg font-medium">{t("title")}</h2>
      <label htmlFor="qr-pdf-text" className="text-sm">
        {t("textLabel")}
      </label>
      <div className="flex flex-wrap items-start gap-2">
        <Input id="qr-pdf-text" className="max-w-xs" value={text} onChange={(e) => setText(e.target.value)} data-testid="qr-pdf-text" />
        <Button type="button" onClick={download} disabled={busy} data-testid="qr-pdf-download">
          {t("download")}
        </Button>
      </div>
      {logoMissing ? (
        <p className="text-sm text-amber-700" role="status" data-testid="qr-pdf-logo-notice">
          {t("logoNotice")}
        </p>
      ) : null}
      {error ? (
        <p className="text-sm text-destructive" role="alert" data-testid="qr-pdf-error">
          {t(`errors.${error}`)}
        </p>
      ) : null}
    </section>
  );
}
