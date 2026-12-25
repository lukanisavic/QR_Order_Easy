"use client";

import { useTranslations } from "next-intl";
import { GALLERY, galleryUrl, type GalleryImage } from "@/lib/menu/gallery";

type Props = { selectedUrl: string | null | undefined; disabled?: boolean; onPick: (image: GalleryImage) => void };

/** Ugrađene slike kategorija (F031), za dijalog slike i za novu kategoriju (F214). */
export function GalleryGrid({ selectedUrl, disabled, onPick }: Props) {
  const t = useTranslations("PanelCategories");
  return (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {GALLERY.map((g) => (
        <li key={g.key}>
          <button
            type="button"
            disabled={disabled}
            aria-label={t("galleryPick", { label: g.label })}
            aria-pressed={selectedUrl === galleryUrl(g)}
            data-testid={`gallery-${g.key}`}
            className="block min-h-11 w-full overflow-hidden rounded-lg border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:ring-2 aria-pressed:ring-primary"
            onClick={() => onPick(g)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={galleryUrl(g)} alt="" loading="lazy" className="aspect-square w-full object-cover" />
            <span className="block truncate px-1 py-0.5 text-xs">{g.label}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
