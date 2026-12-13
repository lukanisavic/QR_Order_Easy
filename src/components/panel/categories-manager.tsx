"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { categoryNameSchema, moveId, type CategoryResult } from "@/lib/menu/categories";

export type CategoryRow = { id: string; name: string; productCount: number };
export type CategoryActions = {
  create: (input: { name: string }) => Promise<CategoryResult>;
  rename: (input: { id: string; name: string }) => Promise<CategoryResult>;
  remove: (input: { id: string }) => Promise<CategoryResult>;
  reorder: (input: { ids: string[] }) => Promise<CategoryResult>;
};

type Editing = { mode: "create" } | { mode: "rename"; row: CategoryRow };

export function CategoriesManager({ categories, actions }: { categories: CategoryRow[]; actions: CategoryActions }) {
  const t = useTranslations("PanelCategories");
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [name, setName] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<CategoryRow | null>(null);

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

  const confirmDelete = () => {
    if (!deleting) return;
    const row = deleting;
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
              <div>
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
                <Button type="button" variant="outline" size="sm" aria-label={t("renameAria", { name: c.name })} onClick={() => openRename(c)}>
                  {t("rename")}
                </Button>
                <Button type="button" variant="destructive" size="sm" aria-label={t("deleteAria", { name: c.name })} onClick={() => setDeleting(c)}>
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
      <Dialog open={deleting !== null} onOpenChange={(o) => (o ? null : setDeleting(null))}>
        <DialogContent data-testid="category-delete-dialog">
          <DialogHeader>
            <DialogTitle>{t("deleteTitle")}</DialogTitle>
            <DialogDescription>
              {deleting && deleting.productCount > 0
                ? t("deleteWithProducts", { name: deleting.name, count: deleting.productCount })
                : t("deleteEmpty", { name: deleting?.name ?? "" })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>{t("cancel")}</DialogClose>
            <Button type="button" variant="destructive" disabled={pending} onClick={confirmDelete}>
              {t("deleteConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
