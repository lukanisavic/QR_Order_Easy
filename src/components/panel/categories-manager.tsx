"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { FilePicker } from "@/components/panel/file-picker";
import { GalleryGrid } from "@/components/panel/gallery-grid";
import { GroupIcon, GroupPicker } from "@/components/panel/group-picker";
import { CategorySuggestions, NewCategoryImage } from "@/components/panel/new-category-fields";
import { BTN, BTN_LINE, BTN_MAIN, EMPTY, FIELD, PAGE_TITLE } from "@/components/panel/ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { categoryNameSchema, moveId, type CategoryResult } from "@/lib/menu/categories";
import { DEFAULT_MENU_GROUP, MENU_GROUPS, type MenuGroup } from "@/lib/menu/groups";
import { validateImageMeta, type ImageResult } from "@/lib/menu/category-image";
import { reportFailure } from "@/lib/report-failure-client";

export type CategoryRow = { id: string; name: string; productCount: number; imageUrl?: string | null; menuGroup?: MenuGroup };
export type CategoryActions = {
  create: (input: { name: string; menuGroup?: MenuGroup; galleryKey?: string }) => Promise<CategoryResult>;
  rename: (input: { id: string; name: string; menuGroup?: MenuGroup }) => Promise<CategoryResult>;
  remove: (input: { id: string }) => Promise<CategoryResult>;
  reorder: (input: { ids: string[] }) => Promise<CategoryResult>;
  /** Svjež broj proizvoda kategorije (čita se kad se otvori dijalog za brisanje); null = nije uspjelo. */
  productCount?: (id: string) => Promise<number | null>;
  uploadImage?: (formData: FormData) => Promise<ImageResult>;
  selectGalleryImage?: (input: { categoryId: string; key: string }) => Promise<ImageResult>;
};

type Editing = { mode: "create" } | { mode: "rename"; row: CategoryRow };

const groupOf = (c: CategoryRow): MenuGroup => c.menuGroup ?? DEFAULT_MENU_GROUP;

export function CategoriesManager({ categories, actions, firstGroup = DEFAULT_MENU_GROUP }: { categories: CategoryRow[]; actions: CategoryActions; firstGroup?: MenuGroup }) {
  const t = useTranslations("PanelCategories");
  const tGroup = useTranslations("MenuGroups");
  // Kao kod gosta: prvo grupa koju je vlasnik izabrao, unutar grupe po redosljedu.
  const sections = [firstGroup, ...MENU_GROUPS.filter((g) => g !== firstGroup)]
    .map((group) => ({ group, rows: categories.filter((c) => groupOf(c) === group) }))
    .filter((s) => s.rows.length > 0);
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [name, setName] = useState("");
  const [group, setGroup] = useState<MenuGroup>(DEFAULT_MENU_GROUP);
  const [galleryKey, setGalleryKey] = useState<string | null>(null);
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
      } catch (e) {
        reportFailure("panel: action call failed", e);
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
      } catch (e) {
        reportFailure("panel: action call failed", e);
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
    setGroup(firstGroup);
    setGalleryKey(null);
    setFieldError(null);
    setEditing({ mode: "create" });
  };
  const openRename = (row: CategoryRow) => {
    setName(row.name);
    setGroup(groupOf(row));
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
        // Grupa i slika se šalju samo kad se razlikuju od podrazumijevanog, odnosno od sačuvanog.
        r =
          editing.mode === "create"
            ? await actions.create({ name: parsed.data, ...(group !== DEFAULT_MENU_GROUP && { menuGroup: group }), ...(galleryKey && { galleryKey }) })
            : await actions.rename({ id: editing.row.id, name: parsed.data, ...(group !== groupOf(editing.row) && { menuGroup: group }) });
      } catch (e) {
        reportFailure("panel: action call failed", e);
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
    let moved = false;
    // Pomjera se unutar grupe; snima se cijeli redosljed onako kako je prikazan.
    const next = sections.flatMap((s) => {
      const ids = s.rows.map((c) => c.id);
      const result = moveId(ids, id, direction);
      if (result !== ids) moved = true;
      return result;
    });
    if (!moved) return;
    start(async () => {
      let r: CategoryResult;
      try {
        r = await actions.reorder({ ids: next });
      } catch (e) {
        reportFailure("panel: action call failed", e);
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
      } catch (e) {
        reportFailure("panel: action call failed", e);
        r = { ok: false, error: "generic" };
      }
      if (r.ok) toast.success(t("deleted"));
      else toast.error(t(`errors.${r.error}`));
      setDeleting(null);
    });
  };

  return (
    <div className="flex w-full max-w-4xl flex-col gap-5" data-testid="categories-manager">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={PAGE_TITLE}>{t("title")}</h1>
        {categories.length > 0 ? (
          <Button type="button" className={BTN_MAIN} onClick={openCreate}>
            {t("add")}
          </Button>
        ) : null}
      </div>
      {categories.length === 0 ? (
        <div className={`${EMPTY} flex flex-col items-center gap-4`} data-testid="categories-empty">
          <p>{t("empty")}</p>
          <Button type="button" className={BTN_MAIN} onClick={openCreate}>
            {t("addFirst")}
          </Button>
        </div>
      ) : (
        <>
          <p className="text-base text-muted-foreground">{t("orderHint")}</p>
          {sections.map(({ group: g, rows }) => (
            <section key={g} className="rounded-2xl border bg-card px-4 py-3 text-card-foreground sm:px-5" data-testid={`category-group-${g}`}>
              <h2 className="flex items-center gap-2 py-1 text-xl font-bold">
                <GroupIcon group={g} className="size-5" />
                {tGroup(g)}
              </h2>
              <ul aria-label={t("listAria", { group: tGroup(g) })}>
                {rows.map((c, idx) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-2 border-t py-3 first:border-t-0 lg:flex-nowrap" data-testid="category-row">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      {c.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={c.imageUrl} alt={t("imageAria", { name: c.name })} className="size-12 shrink-0 rounded-full object-cover" data-testid="category-image" />
                      ) : (
                        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-muted" data-testid="category-icon">
                          <GroupIcon group={g} className="size-6" />
                        </span>
                      )}
                      <div className="flex min-w-0 flex-col">
                        <span className="text-lg font-semibold break-words" data-testid="category-name">
                          {c.name}
                        </span>
                        <span className="text-sm text-muted-foreground">{t("productCount", { count: c.productCount })}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Button type="button" variant="outline" className="size-11 rounded-xl border-[1.5px] border-input bg-card text-lg" disabled={pending || idx === 0} aria-label={t("moveUpAria", { name: c.name })} onClick={() => move(c.id, "up")}>
                        ↑
                      </Button>
                      <Button type="button" variant="outline" className="size-11 rounded-xl border-[1.5px] border-input bg-card text-lg" disabled={pending || idx === rows.length - 1} aria-label={t("moveDownAria", { name: c.name })} onClick={() => move(c.id, "down")}>
                        ↓
                      </Button>
                    </div>
                    <div className="flex w-full flex-wrap gap-1.5 lg:w-auto lg:shrink-0 lg:flex-nowrap">
                      {actions.uploadImage ? (
                        <Button type="button" variant="outline" className={`${BTN_LINE} px-3`} aria-label={t("imageAria", { name: c.name })} onClick={() => setImageFor(c)}>
                          {c.imageUrl ? t("imageChange") : t("imageAdd")}
                        </Button>
                      ) : null}
                      <Button type="button" variant="outline" className={`${BTN_LINE} px-3`} aria-label={t("renameAria", { name: c.name })} onClick={() => openRename(c)}>
                        {t("rename")}
                      </Button>
                      <Button type="button" variant="destructive" className={`${BTN} px-3`} aria-label={t("deleteAria", { name: c.name })} onClick={() => openDelete(c)}>
                        {t("delete")}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
      <Dialog open={editing !== null} onOpenChange={(o) => (o ? null : setEditing(null))}>
        <DialogContent data-testid="category-dialog" showCloseButton={false} className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing?.mode === "rename" ? t("renameTitle") : t("addTitle")}</DialogTitle>
            <DialogDescription>{t(editing?.mode === "rename" ? "renameBody" : "dialogBody")}</DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <GroupPicker name="category-group" legend={t("groupLabel")} value={group} onChange={setGroup} />
            {editing?.mode === "create" ? (
              <CategorySuggestions
                group={group}
                existingNames={categories.map((c) => c.name)}
                onPick={(s) => {
                  setName(s.name);
                  setGroup(s.group);
                  setGalleryKey(s.galleryKey);
                  setFieldError(null);
                }}
              />
            ) : null}
            <div className="flex flex-col gap-1">
              <label htmlFor="category-name" className="text-sm font-medium">
                {t("nameLabel")}
              </label>
              <Input id="category-name" className={FIELD} value={name} onChange={(e) => setName(e.target.value)} aria-invalid={fieldError ? true : undefined} autoComplete="off" />
              {fieldError ? (
                <p role="alert" className="text-sm text-destructive" data-testid="category-name-error">
                  {fieldError}
                </p>
              ) : null}
            </div>
            {editing?.mode === "create" ? <NewCategoryImage group={group} galleryKey={galleryKey} onChange={setGalleryKey} /> : null}
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" className={BTN_LINE} />}>{t("cancel")}</DialogClose>
              <Button type="submit" className={BTN_MAIN} disabled={pending}>
                {t("save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={imageFor !== null} onOpenChange={(o) => (o ? null : closeImage())}>
        <DialogContent data-testid="category-image-dialog" showCloseButton={false} className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("imageTitle")}</DialogTitle>
            <DialogDescription>{t("imageHelp")}</DialogDescription>
          </DialogHeader>
          <form
            className="flex min-w-0 flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              submitImage();
            }}
          >
            <div className="flex flex-col gap-1">
              <label htmlFor="category-image-file" className="text-sm font-medium">
                {t("imageFile")}
              </label>
              <FilePicker
                id="category-image-file"
                testId="category-image-input"
                buttonLabel={t("fileChoose")}
                status={imageFile?.name ?? t("fileNone")}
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
              <fieldset className="flex min-w-0 flex-col gap-2" data-testid="category-gallery">
                <legend className="text-sm font-medium">{t("galleryTitle")}</legend>
                <p className="text-xs text-muted-foreground">{t("galleryHelp")}</p>
                <GalleryGrid selectedUrl={imageFor?.imageUrl} disabled={pending} onPick={(g) => chooseGallery(g.key)} />
              </fieldset>
            ) : null}
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" className={BTN_LINE} />}>{t("cancel")}</DialogClose>
              <Button type="submit" className={BTN_MAIN} disabled={pending}>
                {t("imageUpload")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={deleting !== null} onOpenChange={(o) => (o ? null : setDeleting(null))}>
        <DialogContent data-testid="category-delete-dialog" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{t("deleteTitle")}</DialogTitle>
            <DialogDescription>
              {deleting && (freshCount ?? deleting.productCount) > 0
                ? t("deleteWithProducts", { name: deleting.name, count: freshCount ?? deleting.productCount })
                : t("deleteEmpty", { name: deleting?.name ?? "" })}
            </DialogDescription>
            {countFailed ? (
              <p className="text-sm text-muted-foreground" role="status" data-testid="category-count-warning">
                {t("countUnknown")}
              </p>
            ) : null}
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" className={BTN_LINE} />}>{t("cancel")}</DialogClose>
            <Button type="button" variant="destructive" className={BTN} disabled={pending || countLoading} onClick={confirmDelete}>
              {t("deleteConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
