"use client";

import * as Sentry from "@sentry/nextjs";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { qrPngDataUrl, qrPngFileName, qrSvg } from "@/lib/qr/qr";
import { menuUrl } from "@/lib/qr/token";
import { reportFailure } from "@/lib/report-failure-client";

export function TableQr({ token, name, venueName = "" }: { token: string; name: string; venueName?: string }) {
  const t = useTranslations("PanelTables");
  // Loš NEXT_PUBLIC_SITE_URL ne smije srušiti prikaz: pokaži poruku o grešci (qrFailed) i prijavi u Sentry.
  const [url, urlError] = (() => {
    try {
      return [menuUrl(token, venueName), false] as const;
    } catch {
      return ["", true] as const;
    }
  })();
  const [svg, setSvg] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [dlFailed, setDlFailed] = useState(false);
  async function download() {
    setDlFailed(false);
    try {
      const href = await qrPngDataUrl(url);
      const a = document.createElement("a");
      a.href = href;
      a.download = qrPngFileName(name);
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (e) {
      reportFailure("QR PNG: creation failed", e);
      setDlFailed(true);
    }
  }
  useEffect(() => {
    if (urlError) {
      Sentry.captureMessage("QR: NEXT_PUBLIC_SITE_URL nije ispravan", "error");
      return;
    }
    let live = true;
    qrSvg(url).then(
      (s) => live && setSvg(s),
      (e) => {
        reportFailure("QR: drawing failed", e);
        if (live) setFailed(true);
      },
    );
    return () => {
      live = false;
    };
  }, [url, urlError]);
  if (failed || urlError) return <p className="text-sm text-destructive">{t("errors.qrFailed")}</p>;
  if (!svg) return null;
  const src = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  return (
    <div className="flex flex-col gap-3" data-testid="table-qr">
      <div className="flex items-center justify-center rounded-xl bg-white p-2 ring-1 ring-border">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={t("qrAlt", { name })} width={160} height={160} data-testid="table-qr-img" />
      </div>
      <a href={url} className="inline-flex min-h-11 items-center justify-center text-center text-[15px] break-all text-muted-foreground underline focus-visible:outline-2" data-testid="table-qr-url">
        {url}
      </a>
      <button type="button" onClick={download} className="min-h-12 rounded-xl border-[1.5px] border-foreground bg-card px-4 text-base font-bold text-card-foreground hover:bg-muted focus-visible:outline-2" data-testid="table-qr-download">
        {t("downloadPng")}
      </button>
      {dlFailed ? (
        <p className="text-base text-destructive" role="alert">
          {t("errors.downloadFailed")}
        </p>
      ) : null}
    </div>
  );
}
