"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { GalleryGrid } from "@/components/panel/gallery-grid";
import { GroupIcon } from "@/components/panel/group-picker";
import { BTN_LINE } from "@/components/panel/ui";
import { Button } from "@/components/ui/button";
import { findGalleryImage, galleryUrl } from "@/lib/menu/gallery";
import type { MenuGroup } from "@/lib/menu/groups";
import { availableSuggestions, type CategorySuggestion } from "@/lib/menu/suggestions";

/** F214 (AS-206): prijedlozi izabrane grupe kojih lokal još nema; dodir popunjava naziv, grupu i sliku. */
export function CategorySuggestions({ group, existingNames, onPick }: { group: MenuGroup; existingNames: string[]; onPick: (s: CategorySuggestion) => void }) {
  const t = useTranslations("PanelCategories");
  const list = availableSuggestions(group, existingNames);
  return (
    <div className="flex flex-col gap-2" data-testid="category-suggestions">
      <p className="text-sm font-medium">{t("suggestions")}</p>
      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("suggestionsUsed")}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {list.map((s) => {
            const image = findGalleryImage(s.galleryKey);
            return (
              <li key={s.name}>
                <button
                  type="button"
                  onClick={() => onPick(s)}
                  className="flex min-h-11 items-center gap-2 rounded-full border border-input bg-card py-1 pr-4 pl-1.5 text-sm font-medium text-card-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={galleryUrl(image)} alt="" className="size-8 rounded-full object-cover" />
                  ) : (
                    <span className="flex size-8 items-center justify-center rounded-full bg-muted">
                      <GroupIcon group={s.group} className="size-4" />
                    </span>
                  )}
                  {s.name}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Slika nove kategorije (samo iz galerije; sopstvena se otprema poslije, dugmetom „Postavi sliku“). */
export function NewCategoryImage({ group, galleryKey, onChange }: { group: MenuGroup; galleryKey: string | null; onChange: (key: string | null) => void }) {
  const t = useTranslations("PanelCategories");
  const [open, setOpen] = useState(false);
  const image = findGalleryImage(galleryKey);
  return (
    <div className="flex flex-col gap-2" data-testid="new-category-image">
      <p className="text-sm font-medium">{t("image")}</p>
      <div className="flex flex-wrap items-center gap-3">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={galleryUrl(image)} alt={t("imagePreview")} className="size-16 rounded-full object-cover" data-testid="new-category-preview" />
        ) : (
          <span className="flex size-16 items-center justify-center rounded-full bg-muted" data-testid="new-category-icon">
            <GroupIcon group={group} className="size-7" />
          </span>
        )}
        {image ? null : <span className="text-sm text-muted-foreground">{t("imageNone")}</span>}
        <Button type="button" variant="outline" className={BTN_LINE} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {image ? t("imagePickOther") : t("imagePick")}
        </Button>
        {image ? (
          <Button type="button" variant="outline" className={BTN_LINE} onClick={() => onChange(null)}>
            {t("imageRemove")}
          </Button>
        ) : null}
      </div>
      {open ? (
        <GalleryGrid
          selectedUrl={image ? galleryUrl(image) : null}
          onPick={(g) => {
            onChange(g.key);
            setOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}
