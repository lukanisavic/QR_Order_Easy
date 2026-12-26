"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { GroupIcon } from "@/components/panel/group-picker";
import { BTN, BTN_LINE, BTN_MAIN, CARD, EMPTY, FIELD, PAGE_TITLE, SELECT } from "@/components/panel/ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatPrice } from "@/lib/format/price";
import { DEFAULT_MENU_GROUP, MENU_GROUPS, type MenuGroup } from "@/lib/menu/groups";
import { fieldErrors, productFieldsSchema, type ProductErrorKey, type ProductResult } from "@/lib/menu/products";
import { reportFailure } from "@/lib/report-failure-client";

export type ProductCategory = { id: string; name: string; menuGroup?: MenuGroup };
export type ProductItem = { id: string; categoryId: string; name: string; description: string | null; price: number; isHidden?: boolean };
export type ProductActions = {
  create: (input: { name: string; description: string; price: string; categoryId: string }) => Promise<ProductResult>;
  update: (input: { id: string; name: string; description: string; price: string; categoryId: string }) => Promise<ProductResult>;
  remove: (input: { id: string }) => Promise<ProductResult>;
  setPrice: (input: { id: string; price: string }) => Promise<ProductResult>;
  setHidden: (input: { id: string; hidden: boolean }) => Promise<ProductResult>;
};

type Editing = { mode: "create" } | { mode: "edit"; item: ProductItem };
type Form = { name: string; description: string; price: string; categoryId: string };
type Errors = Partial<Record<keyof Form, ProductErrorKey>>;

export function ProductsManager({ categories, products, actions, categoriesHref = "/panel/kategorije" }: { categories: ProductCategory[]; products: ProductItem[]; actions: ProductActions; categoriesHref?: string }) {
  const t = useTranslations("PanelProducts");
  const tGroup = useTranslations("MenuGroups");
  const groupOf = (c: ProductCategory) => c.menuGroup ?? DEFAULT_MENU_GROUP;
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [form, setForm] = useState<Form>({ name: "", description: "", price: "", categoryId: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [deleting, setDeleting] = useState<ProductItem | null>(null);

  const openCreate = () => {
    setForm({ name: "", description: "", price: "", categoryId: categories[0]?.id ?? "" });
    setErrors({});
    setEditing({ mode: "create" });
  };
  const openEdit = (item: ProductItem) => {
    setForm({ name: item.name, description: item.description ?? "", price: String(item.price).replace(".", ","), categoryId: item.categoryId });
    setErrors({});
    setEditing({ mode: "edit", item });
  };

  const submit = () => {
    if (!editing) return;
    const found = fieldErrors(form);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }
    setErrors({});
    const parsed = productFieldsSchema.safeParse(form);
    if (!parsed.success) return;
    start(async () => {
      let r: ProductResult;
      try {
        r = editing.mode === "create" ? await actions.create(form) : await actions.update({ id: editing.item.id, ...form });
      } catch (e) {
        reportFailure("panel: action call failed", e);
        r = { ok: false, error: "generic" };
      }
      if (r.ok) {
        toast.success(t(editing.mode === "create" ? "created" : "updated"));
        setEditing(null);
      } else if (r.error === "nameRequired" || r.error === "nameTooLong") setErrors({ name: r.error });
      else if (r.error === "descriptionTooLong") setErrors({ description: r.error });
      else if (r.error === "priceInvalid") setErrors({ price: r.error });
      else if (r.error === "categoryRequired") setErrors({ categoryId: r.error });
      else toast.error(t(`errors.${r.error}`));
    });
  };

  const confirmDelete = () => {
    if (!deleting) return;
    const item = deleting;
    start(async () => {
      let r: ProductResult;
      try {
        r = await actions.remove({ id: item.id });
      } catch (e) {
        reportFailure("panel: action call failed", e);
        r = { ok: false, error: "generic" };
      }
      if (r.ok) toast.success(t("deleted"));
      else toast.error(t(`errors.${r.error}`));
      setDeleting(null);
    });
  };

  const [quickId, setQuickId] = useState<string | null>(null);
  const [quickPrice, setQuickPrice] = useState("");
  const [quickError, setQuickError] = useState<ProductErrorKey | null>(null);

  const saveQuickPrice = (item: ProductItem) => {
    const f = fieldErrors({ name: item.name, description: null, price: quickPrice, categoryId: item.categoryId });
    if (f.price) {
      setQuickError(f.price);
      return;
    }
    setQuickError(null);
    start(async () => {
      let r: ProductResult;
      try {
        r = await actions.setPrice({ id: item.id, price: quickPrice });
      } catch (e) {
        reportFailure("panel: action call failed", e);
        r = { ok: false, error: "generic" };
      }
      if (r.ok) {
        toast.success(t("priceUpdated"));
        setQuickId(null);
      } else if (r.error === "priceInvalid") setQuickError("priceInvalid");
      else toast.error(t(`errors.${r.error}`));
    });
  };

  const toggleHidden = (item: ProductItem) => {
    const hidden = !item.isHidden;
    start(async () => {
      let r: ProductResult;
      try {
        r = await actions.setHidden({ id: item.id, hidden });
      } catch (e) {
        reportFailure("panel: action call failed", e);
        r = { ok: false, error: "generic" };
      }
      if (r.ok) toast.success(t(hidden ? "hiddenDone" : "shownDone"));
      else toast.error(t(`errors.${r.error}`));
    });
  };

  const err = (k: keyof Form) => (errors[k] ? t(`errors.${errors[k]}`) : null);

  return (
    <div className="flex flex-col gap-5" data-testid="products-manager">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={PAGE_TITLE}>{t("title")}</h1>
        {categories.length > 0 && products.length > 0 ? (
          <Button type="button" className={BTN_MAIN} onClick={openCreate}>
            {t("add")}
          </Button>
        ) : null}
      </div>
      {categories.length === 0 ? (
        <div className={`${EMPTY} flex flex-col items-center gap-4`} data-testid="products-no-categories">
          <p>{t("noCategories")}</p>
          <Link href={categoriesHref} className="inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-5 font-bold text-primary-foreground focus-visible:outline-2">
            {t("goToCategories")}
          </Link>
        </div>
      ) : products.length === 0 ? (
        <div className={`${EMPTY} flex flex-col items-center gap-4`} data-testid="products-empty">
          <p>{t("empty")}</p>
          <Button type="button" className={BTN_MAIN} onClick={openCreate}>
            {t("addFirst")}
          </Button>
        </div>
      ) : (
        categories.map((c) => {
          const items = products.filter((p) => p.categoryId === c.id);
          return (
            <section key={c.id} className={`${CARD} px-4 py-3 sm:px-5`} data-testid="products-category">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h2 className="py-1 text-xl font-bold [overflow-wrap:anywhere]">{c.name}</h2>
                <span className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-0.5 text-sm font-semibold" data-testid="products-category-group">
                  <GroupIcon group={groupOf(c)} className="size-4" />
                  {tGroup(groupOf(c))}
                </span>
              </div>
              {items.length === 0 ? (
                <p className="py-2 text-base text-muted-foreground">{t("categoryEmpty")}</p>
              ) : (
                <ul>
                  {items.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t py-3" data-testid="product-row">
                      <div className="flex min-w-0 flex-[1_1_180px] flex-col items-start gap-0.5 [overflow-wrap:anywhere]">
                        <span className="text-lg font-semibold" data-testid="product-name">
                          {p.name}
                        </span>
                        {p.isHidden ? (
                          <span className="rounded-full border-[1.5px] border-dashed border-input px-2.5 text-sm font-semibold text-muted-foreground" data-testid="product-hidden-badge">
                            {t("hiddenBadge")}
                          </span>
                        ) : null}
                        {p.description ? <span className="text-[15px] text-muted-foreground">{p.description}</span> : null}
                      </div>
                      {quickId === p.id ? (
                        <div className="flex flex-col gap-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Input
                              aria-label={t("quickPriceAria", { name: p.name })}
                              inputMode="decimal"
                              className={`${FIELD} w-24`}
                              value={quickPrice}
                              onChange={(e) => setQuickPrice(e.target.value)}
                              aria-invalid={quickError ? true : undefined}
                              autoComplete="off"
                            />
                            <Button type="button" className={BTN_MAIN} disabled={pending} aria-label={t("quickSaveAria", { name: p.name })} onClick={() => saveQuickPrice(p)}>
                              {t("save")}
                            </Button>
                            <Button type="button" variant="outline" className={BTN_LINE} onClick={() => setQuickId(null)}>
                              {t("cancel")}
                            </Button>
                          </div>
                          {quickError ? (
                            <p role="alert" className="text-sm text-destructive" data-testid="product-quick-price-error">
                              {t(`errors.${quickError}`)}
                            </p>
                          ) : null}
                        </div>
                      ) : (
                        <span className="shrink-0 text-lg font-bold tabular-nums" data-testid="product-price">
                          {formatPrice(p.price)}
                        </span>
                      )}
                      <div className="flex w-full flex-wrap gap-1.5 xl:w-auto">
                        {quickId === p.id ? null : (
                          <Button
                            type="button"
                            variant="outline"
                            className={`${BTN_LINE} px-2.5`}
                            aria-label={t("quickPriceEditAria", { name: p.name })}
                            onClick={() => {
                              setQuickId(p.id);
                              setQuickPrice(String(p.price).replace(".", ","));
                              setQuickError(null);
                            }}
                          >
                            {t("quickPrice")}
                          </Button>
                        )}
                        <Button type="button" variant="outline" className={`${BTN_LINE} px-2.5`} disabled={pending} aria-label={t(p.isHidden ? "showAria" : "hideAria", { name: p.name })} onClick={() => toggleHidden(p)}>
                          {t(p.isHidden ? "show" : "hide")}
                        </Button>
                        <Button type="button" variant="outline" className={`${BTN_LINE} px-2.5`} aria-label={t("editAria", { name: p.name })} onClick={() => openEdit(p)}>
                          {t("edit")}
                        </Button>
                        <Button type="button" variant="destructive" className={`${BTN} px-2.5`} aria-label={t("deleteAria", { name: p.name })} onClick={() => setDeleting(p)}>
                          {t("delete")}
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })
      )}
      <Dialog open={editing !== null} onOpenChange={(o) => (o ? null : setEditing(null))}>
        <DialogContent data-testid="product-dialog" className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing?.mode === "edit" ? t("editTitle") : t("addTitle")}</DialogTitle>
            <DialogDescription>{t("dialogBody")}</DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-3"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <div className="flex flex-col gap-1">
              <label htmlFor="product-name" className="text-base font-semibold">
                {t("nameLabel")}
              </label>
              <Input className={FIELD} id="product-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} aria-invalid={errors.name ? true : undefined} autoComplete="off" />
              {err("name") ? (
                <p role="alert" className="text-sm text-destructive" data-testid="product-name-error">
                  {err("name")}
                </p>
              ) : null}
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="product-description" className="text-base font-semibold">
                {t("descriptionLabel")}
              </label>
              <textarea
                id="product-description"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                aria-invalid={errors.description ? true : undefined}
                className="w-full rounded-xl border-[1.5px] border-input bg-card px-3 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
              {err("description") ? (
                <p role="alert" className="text-sm text-destructive" data-testid="product-description-error">
                  {err("description")}
                </p>
              ) : null}
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="product-price" className="text-base font-semibold">
                {t("priceLabel")}
              </label>
              <Input className={FIELD} id="product-price" inputMode="decimal" placeholder="3,50" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} aria-invalid={errors.price ? true : undefined} autoComplete="off" />
              {err("price") ? (
                <p role="alert" className="text-sm text-destructive" data-testid="product-price-error">
                  {err("price")}
                </p>
              ) : null}
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="product-category" className="text-base font-semibold">
                {t("categoryLabel")}
              </label>
              <select
                id="product-category"
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                aria-invalid={errors.categoryId ? true : undefined}
                className={SELECT}
              >
                <option value="">{t("categoryPlaceholder")}</option>
                {MENU_GROUPS.filter((g) => categories.some((c) => groupOf(c) === g)).map((g) => (
                  <optgroup key={g} label={tGroup(g)}>
                    {categories
                      .filter((c) => groupOf(c) === g)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
              {err("categoryId") ? (
                <p role="alert" className="text-sm text-destructive" data-testid="product-category-error">
                  {err("categoryId")}
                </p>
              ) : null}
            </div>
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" className={BTN_LINE} />}>{t("cancel")}</DialogClose>
              <Button type="submit" className={BTN_MAIN} disabled={pending}>
                {t("save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={deleting !== null} onOpenChange={(o) => (o ? null : setDeleting(null))}>
        <DialogContent data-testid="product-delete-dialog">
          <DialogHeader>
            <DialogTitle>{t("deleteTitle")}</DialogTitle>
            <DialogDescription>{t("deleteBody", { name: deleting?.name ?? "" })}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" className={BTN_LINE} />}>{t("cancel")}</DialogClose>
            <Button type="button" variant="destructive" className={BTN} disabled={pending} onClick={confirmDelete}>
              {t("deleteConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
