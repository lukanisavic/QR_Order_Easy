"use client";

import * as Sentry from "@sentry/nextjs";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { BTN_MAIN, CARD, EMPTY, FIELD, SECTION_TITLE } from "@/components/panel/ui";
import { NOTE } from "@/components/staff/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { loadVenueLogo } from "@/lib/qr/logo";
import { buildQrPdf, DEFAULT_CARD_TEXT, parseCardText, qrPdfFileName, type CardTextError, type PdfTable } from "@/lib/qr/pdf";
import { menuUrl } from "@/lib/qr/token";
import { reportFailure } from "@/lib/report-failure-client";

export type PdfTableItem = { name: string; token: string };

export function QrPdfExport({ tables, logoUrl, venueName = "" }: { tables: PdfTableItem[]; logoUrl: string | null; venueName?: string }) {
  const t = useTranslations("PanelQrPdf");
  const [text, setText] = useState(DEFAULT_CARD_TEXT);
  const [error, setError] = useState<CardTextError | "generic" | null>(null);
  const [busy, setBusy] = useState(false);
  const [logoMissing, setLogoMissing] = useState(false);

  if (tables.length === 0) {
    return (
      <p className={`${EMPTY} mt-5`} data-testid="qr-pdf-empty">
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
    } catch (e) {
      reportFailure("QR PDF: creation failed", e);
      setError("generic");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`${CARD} mt-5 flex flex-col gap-3 p-5`} data-testid="qr-pdf-export">
      <h2 className={SECTION_TITLE}>{t("title")}</h2>
      <label htmlFor="qr-pdf-text" className="text-base font-semibold">
        {t("textLabel")}
      </label>
      <div className="flex flex-wrap items-start gap-2">
        <Input id="qr-pdf-text" className={`${FIELD} max-w-sm flex-[1_1_220px]`} value={text} onChange={(e) => setText(e.target.value)} data-testid="qr-pdf-text" />
        <Button type="button" className={`${BTN_MAIN} bg-foreground text-background hover:bg-foreground/85`} onClick={download} disabled={busy} data-testid="qr-pdf-download">
          {t("download")}
        </Button>
      </div>
      {logoMissing ? (
        <p className={NOTE} role="status" data-testid="qr-pdf-logo-notice">
          {t("logoNotice")}
        </p>
      ) : null}
      {error ? (
        <p className="text-base text-destructive" role="alert" data-testid="qr-pdf-error">
          {t(`errors.${error}`)}
        </p>
      ) : null}
    </section>
  );
}
