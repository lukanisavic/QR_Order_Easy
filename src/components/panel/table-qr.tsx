"use client";

import * as Sentry from "@sentry/nextjs";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { qrPngDataUrl, qrPngFileName, qrSvg } from "@/lib/qr/qr";
import { menuUrl } from "@/lib/qr/token";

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
    } catch {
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
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [url, urlError]);
  if (failed || urlError) return <p className="text-sm text-destructive">{t("errors.qrFailed")}</p>;
  if (!svg) return null;
  const src = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  return (
    <div className="flex items-center gap-3" data-testid="table-qr">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={t("qrAlt", { name })} width={96} height={96} data-testid="table-qr-img" />
      <a href={url} className="break-all text-xs text-muted-foreground underline" data-testid="table-qr-url">
        {url}
      </a>
      <button type="button" onClick={download} className="rounded border px-2 py-1 text-xs" data-testid="table-qr-download">
        {t("downloadPng")}
      </button>
      {dlFailed ? (
        <p className="text-xs text-destructive" role="alert">
          {t("errors.downloadFailed")}
        </p>
      ) : null}
    </div>
  );
}
