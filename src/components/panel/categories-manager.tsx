"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { categoryNameSchema, moveId, type CategoryResult } from "@/lib/menu/categories";
import { GALLERY, galleryUrl } from "@/lib/menu/gallery";
import { validateImageMeta, type ImageResult } from "@/lib/menu/category-image";

export type CategoryRow = { id: string; name: string; productCount: number; imageUrl?: string | null };
export type CategoryActions = {
  create: (input: { name: string }) => Promise<CategoryResult>;
  rename: (input: { id: string; name: string }) => Promise<CategoryResult>;
  remove: (input: { id: string }) => Promise<CategoryResult>;
  reorder: (input: { ids: string[] }) => Promise<CategoryResult>;
  /** Svjež broj proizvoda kategorije (čita se kad se otvori dijalog za brisanje); null = nije uspjelo. */
  productCount?: (id: string) => Promise<number | null>;
  uploadImage?: (formData: FormData) => Promise<ImageResult>;
  selectGalleryImage?: (input: { categoryId: string; key: string }) => Promise<ImageResult>;
};

type Editing = { mode: "create" } | { mode: "rename"; row: CategoryRow };

export function CategoriesManager({ categories, actions }: { categories: CategoryRow[]; actions: CategoryActions }) {
  const t = useTranslations("PanelCategories");
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [name, setName] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<CategoryRow | null>(null);
  const [freshCount, setFreshCount] = useState<number | null>(null);
  const [countLoading, setCountLoading] = useState(false);
  const [countFailed, setCountFailed] = useState(false);
  // Odgovor za red koji više nije izabran (brza promjena dijaloga) se ignoriše.
  const countReq = useRef(0);
  const [imageFor, setImageFor] = useState<CategoryRow | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);

  const closeImage = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setImageFile(null);
    setImageError(null);
    setImageFor(null);
  };
  const pickImage = (file: File | null) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setImageFile(null);
    if (!file) {
      setImageError(null);
      return;
    }
    const err = validateImageMeta(file);
    if (err) {
      setImageError(t(`errors.${err}`));
      return;
    }
    setImageError(null);
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };
  const submitImage = () => {
    if (!imageFor || !actions.uploadImage) return;
    if (!imageFile) {
      setImageError(t("errors.imageRequired"));
      return;
    }
    const fd = new FormData();
    fd.set("categoryId", imageFor.id);
    fd.set("file", imageFile);
    const upload = actions.uploadImage;
    start(async () => {
      let r: ImageResult;
      try {
        r = await upload(fd);
      } catch {
        r = { ok: false, error: "generic" };
      }
      if (r.ok) {
        toast.success(t("imageSaved"));
        closeImage();
      } else if (r.error === "imageTooLarge" || r.error === "imageBadType" || r.error === "imageRequired") {
        setImageError(t(`errors.${r.error}`));
      } else {
        toast.error(t(`errors.${r.error}`));
      }
    });
  };

  const chooseGallery = (key: string) => {
    if (!imageFor || !actions.selectGalleryImage) return;
    const select = actions.selectGalleryImage;
    const categoryId = imageFor.id;
    start(async () => {
      let r: ImageResult;
      try {
        r = await select({ categoryId, key });
      } catch {
        r = { ok: false, error: "generic" };
      }
      if (r.ok) {
        toast.success(t("gallerySaved"));
        closeImage();
      } else {
        toast.error(t(`errors.${r.error}`));
      }
    });
  };

  const openCreate = () => {
    setName("");
    setFieldError(null);
    setEditing({ mode: "create" });
  };
  const openRename = (row: CategoryRow) => {
    setName(row.name);
    setFieldError(null);
    setEditing({ mode: "rename", row });
  };

  const submit = () => {
    if (!editing) return;
    const parsed = categoryNameSchema.safeParse(name);
    if (!parsed.success) {
      setFieldError(t(`errors.${parsed.error.issues[0]?.message === "nameTooLong" ? "nameTooLong" : "nameRequired"}`));
      return;
    }
    setFieldError(null);
    start(async () => {
      let r: CategoryResult;
      try {
        r = editing.mode === "create" ? await actions.create({ name: parsed.data }) : await actions.rename({ id: editing.row.id, name: parsed.data });
      } catch {
        r = { ok: false, error: "generic" };
      }
      if (r.ok) {
        toast.success(t(editing.mode === "create" ? "created" : "renamed"));
        setEditing(null);
      } else if (r.error === "nameRequired" || r.error === "nameTooLong") {
        setFieldError(t(`errors.${r.error}`));
      } else {
        toast.error(t(`errors.${r.error}`));
      }
    });
  };

  const move = (id: string, direction: "up" | "down") => {
    const ids = categories.map((c) => c.id);
    const next = moveId(ids, id, direction);
    if (next === ids) return;
    start(async () => {
      let r: CategoryResult;
      try {
        r = await actions.reorder({ ids: next });
      } catch {
        r = { ok: false, error: "generic" };
      }
      if (r.ok) toast.success(t("reordered"));
      else toast.error(t(`errors.${r.error}`));
    });
  };

  const openDelete = (row: CategoryRow) => {
    const req = ++countReq.current;
    setFreshCount(null);
    setCountFailed(false);
    setDeleting(row);
    if (!actions.productCount) return;
    setCountLoading(true);
    actions
      .productCount(row.id)
      .then((n) => {
        if (req !== countReq.current) return;
        setFreshCount(typeof n === "number" ? n : null);
        setCountFailed(typeof n !== "number");
      })
      .catch(() => {
        if (req !== countReq.current) return;
        setFreshCount(null);
        setCountFailed(true);
      })
      .finally(() => {
        if (req === countReq.current) setCountLoading(false);
      });
  };

  const confirmDelete = () => {
    if (!deleting) return;
    const row = deleting;
    countReq.current++;
    start(async () => {
      let r: CategoryResult;
      try {
        r = await actions.remove({ id: row.id });
      } catch {
        r = { ok: false, error: "generic" };
      }
      if (r.ok) toast.success(t("deleted"));
      else toast.error(t(`errors.${r.error}`));
      setDeleting(null);
    });
  };

  return (
    <div className="flex flex-col gap-4" data-testid="categories-manager">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">{t("title")}</h1>
        {categories.length > 0 ? (
          <Button type="button" onClick={openCreate}>
            {t("add")}
          </Button>
        ) : null}
      </div>
      {categories.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-lg border p-4" data-testid="categories-empty">
          <p>{t("empty")}</p>
          <Button type="button" onClick={openCreate}>
            {t("addFirst")}
          </Button>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {categories.map((c, idx) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3" data-testid="category-row">
              <div className="flex items-center gap-3">
                {c.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.imageUrl} alt={t("imageAria", { name: c.name })} className="size-12 rounded object-cover" data-testid="category-image" />
                ) : null}
                <span className="font-medium" data-testid="category-name">
                  {c.name}
                </span>{" "}
                <span className="text-sm text-muted-foreground">{t("productCount", { count: c.productCount })}</span>
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" disabled={pending || idx === 0} aria-label={t("moveUpAria", { name: c.name })} onClick={() => move(c.id, "up")}>
                  ↑
                </Button>
                <Button type="button" variant="outline" size="sm" disabled={pending || idx === categories.length - 1} aria-label={t("moveDownAria", { name: c.name })} onClick={() => move(c.id, "down")}>
                  ↓
                </Button>
                {actions.uploadImage ? (
                  <Button type="button" variant="outline" size="sm" aria-label={t("imageAria", { name: c.name })} onClick={() => setImageFor(c)}>
                    {c.imageUrl ? t("imageChange") : t("imageAdd")}
                  </Button>
                ) : null}
                <Button type="button" variant="outline" size="sm" aria-label={t("renameAria", { name: c.name })} onClick={() => openRename(c)}>
                  {t("rename")}
                </Button>
                <Button type="button" variant="destructive" size="sm" aria-label={t("deleteAria", { name: c.name })} onClick={() => openDelete(c)}>
                  {t("delete")}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={editing !== null} onOpenChange={(o) => (o ? null : setEditing(null))}>
        <DialogContent data-testid="category-dialog">
          <DialogHeader>
            <DialogTitle>{editing?.mode === "rename" ? t("renameTitle") : t("addTitle")}</DialogTitle>
            <DialogDescription>{t("dialogBody")}</DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <div className="flex flex-col gap-1">
              <label htmlFor="category-name" className="text-sm font-medium">
                {t("nameLabel")}
              </label>
              <Input id="category-name" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={fieldError ? true : undefined} autoComplete="off" />
              {fieldError ? (
                <p role="alert" className="text-sm text-destructive" data-testid="category-name-error">
                  {fieldError}
                </p>
              ) : null}
            </div>
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" />}>{t("cancel")}</DialogClose>
              <Button type="submit" disabled={pending}>
                {t("save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={imageFor !== null} onOpenChange={(o) => (o ? null : closeImage())}>
        <DialogContent data-testid="category-image-dialog" className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("imageTitle")}</DialogTitle>
            <DialogDescription>{t("imageHelp")}</DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              submitImage();
            }}
          >
            <div className="flex flex-col gap-1">
              <label htmlFor="category-image-file" className="text-sm font-medium">
                {t("imageFile")}
              </label>
              <input
                id="category-image-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                data-testid="category-image-input"
                onChange={(e) => pickImage(e.target.files?.[0] ?? null)}
              />
              {imageError ? (
                <p role="alert" className="text-sm text-destructive" data-testid="category-image-error">
                  {imageError}
                </p>
              ) : null}
            </div>
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt={t("imagePreview")} className="max-h-48 rounded object-contain" data-testid="category-image-preview" />
            ) : null}
            {actions.selectGalleryImage ? (
              <fieldset className="flex flex-col gap-2" data-testid="category-gallery">
                <legend className="text-sm font-medium">{t("galleryTitle")}</legend>
                <p className="text-xs text-muted-foreground">{t("galleryHelp")}</p>
                <ul className="grid grid-cols-4 gap-2">
                  {GALLERY.map((g) => (
                    <li key={g.key}>
                      <button
                        type="button"
                        disabled={pending}
                        aria-label={t("galleryPick", { label: g.label })}
                        aria-pressed={imageFor?.imageUrl === galleryUrl(g)}
                        data-testid={`gallery-${g.key}`}
                        className="block w-full overflow-hidden rounded border focus-visible:outline-2 focus-visible:outline-offset-2 aria-pressed:ring-2 aria-pressed:ring-primary"
                        onClick={() => chooseGallery(g.key)}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={galleryUrl(g)} alt="" loading="lazy" className="aspect-square w-full object-cover" />
                        <span className="block truncate px-1 text-xs">{g.label}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </fieldset>
            ) : null}
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" />}>{t("cancel")}</DialogClose>
              <Button type="submit" disabled={pending}>
                {t("imageUpload")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={deleting !== null} onOpenChange={(o) => (o ? null : setDeleting(null))}>
        <DialogContent data-testid="category-delete-dialog">
          <DialogHeader>
            <DialogTitle>{t("deleteTitle")}</DialogTitle>
            <DialogDescription>
              {deleting && (freshCount ?? deleting.productCount) > 0
                ? t("deleteWithProducts", { name: deleting.name, count: freshCount ?? deleting.productCount })
                : t("deleteEmpty", { name: deleting?.name ?? "" })}
            </DialogDescription>
            {countFailed ? (
              <p className="text-sm text-amber-700" role="status" data-testid="category-count-warning">
                {t("countUnknown")}
              </p>
            ) : null}
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>{t("cancel")}</DialogClose>
            <Button type="button" variant="destructive" disabled={pending || countLoading} onClick={confirmDelete}>
              {t("deleteConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
