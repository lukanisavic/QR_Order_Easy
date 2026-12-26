"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { BTN, BTN_LINE, BTN_MAIN, CARD, EMPTY, FIELD, PAGE_TITLE } from "@/components/panel/ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TableQr } from "@/components/panel/table-qr";
import { Input } from "@/components/ui/input";
import { addTablesSchema, tableErrorKey, tableNameSchema, type TableErrorKey, type TableResult } from "@/lib/tables/tables";
import { reportFailure } from "@/lib/report-failure-client";

export type TableItem = { id: string; name: string; number: number; token: string; isActive: boolean };
export type TableActions = {
  add: (input: { count: number }) => Promise<TableResult>;
  rename: (input: { id: string; name: string }) => Promise<TableResult>;
  remove: (input: { id: string }) => Promise<TableResult>;
  setActive: (input: { id: string; active: boolean }) => Promise<TableResult>;
};

export function TablesManager({ tables, actions, venueName }: { tables: TableItem[]; actions: TableActions; venueName?: string }) {
  const t = useTranslations("PanelTables");
  const [pending, start] = useTransition();
  const [count, setCount] = useState("");
  const [countError, setCountError] = useState<TableErrorKey | null>(null);
  const [renaming, setRenaming] = useState<TableItem | null>(null);
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<TableErrorKey | null>(null);
  const [deleting, setDeleting] = useState<TableItem | null>(null);

  const call = async (fn: () => Promise<TableResult>): Promise<TableResult> => {
    try {
      return await fn();
    } catch (e) {
      reportFailure("panel: action call failed", e);
      return { ok: false, error: "generic" };
    }
  };

  const addCount = (n: unknown, fromField: boolean) => {
    const p = addTablesSchema.safeParse({ count: n });
    if (!p.success) {
      if (fromField) setCountError(tableErrorKey(p.error.issues));
      return;
    }
    setCountError(null);
    start(async () => {
      const r = await call(() => actions.add({ count: p.data.count }));
      if (r.ok) {
        toast.success(t(p.data.count === 1 ? "addedOne" : "addedMany", { count: p.data.count }));
        if (fromField) setCount("");
      } else if (fromField && (r.error === "countInvalid" || r.error === "countTooMany")) setCountError(r.error);
      else toast.error(t(`errors.${r.error}`));
    });
  };

  const submitRename = () => {
    if (!renaming) return;
    const p = tableNameSchema.safeParse(name);
    if (!p.success) {
      setNameError(tableErrorKey(p.error.issues));
      return;
    }
    setNameError(null);
    const item = renaming;
    start(async () => {
      const r = await call(() => actions.rename({ id: item.id, name }));
      if (r.ok) {
        toast.success(t("renamed"));
        setRenaming(null);
      } else if (r.error === "nameRequired" || r.error === "nameTooLong") setNameError(r.error);
      else toast.error(t(`errors.${r.error}`));
    });
  };

  const toggleActive = (item: TableItem) => {
    const next = !item.isActive;
    start(async () => {
      const r = await call(() => actions.setActive({ id: item.id, active: next }));
      if (r.ok) toast.success(t(next ? "activated" : "deactivated"));
      else toast.error(t(`errors.${r.error}`));
    });
  };

  const confirmDelete = () => {
    if (!deleting) return;
    const item = deleting;
    start(async () => {
      const r = await call(() => actions.remove({ id: item.id }));
      if (r.ok) toast.success(t("deleted"));
      else toast.error(t(`errors.${r.error}`));
      setDeleting(null);
    });
  };

  return (
    <div className="flex flex-col gap-5" data-testid="tables-manager">
      <h1 className={PAGE_TITLE}>{t("title")}</h1>
      <div className={`${CARD} flex flex-col gap-4 p-5 sm:flex-row sm:flex-wrap sm:items-end sm:gap-6`}>
        <Button type="button" className={BTN_MAIN} disabled={pending} onClick={() => addCount(1, false)}>
          {t("addOne")}
        </Button>
        <form
          className="flex flex-col gap-1"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            addCount(count, true);
          }}
        >
          <label htmlFor="tables-count" className="text-base font-semibold">
            {t("countLabel")}
          </label>
          <div className="flex gap-2">
            <Input id="tables-count" inputMode="numeric" className={`${FIELD} w-28`} value={count} onChange={(e) => setCount(e.target.value)} aria-invalid={countError ? true : undefined} autoComplete="off" />
            <Button type="submit" variant="outline" className={BTN_LINE} disabled={pending}>
              {t("addMany")}
            </Button>
          </div>
          {countError ? (
            <p role="alert" className="text-sm text-destructive" data-testid="tables-count-error">
              {t(`errors.${countError}`)}
            </p>
          ) : null}
        </form>
      </div>
      {tables.length === 0 ? (
        <div className={`${EMPTY} flex flex-col items-center gap-4`} data-testid="tables-empty">
          <p>{t("empty")}</p>
          <Button type="button" className={BTN_LINE} variant="outline" disabled={pending} onClick={() => addCount(1, false)}>
            {t("addFirst")}
          </Button>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {tables.map((x) => (
            <li key={x.id} className={`${CARD} flex min-w-0 flex-col gap-3`} data-testid="table-row">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="min-w-0 text-[22px] font-bold [overflow-wrap:anywhere]" data-testid="table-name">
                  {x.name}
                </h2>
                <span className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${x.isActive ? "bg-muted text-foreground" : "border-[1.5px] border-dashed border-input text-muted-foreground"}`} data-testid="table-active-status">
                  <span aria-hidden="true" className={`size-2.5 rounded-full border-2 ${x.isActive ? "border-foreground bg-foreground" : "border-input"}`} />
                  {t(x.isActive ? "statusActive" : "statusInactive")}
                </span>
              </div>
              <TableQr token={x.token} name={x.name} venueName={venueName} />
              <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t pt-3">
                <Button type="button" variant="outline" className={`${BTN_LINE} px-2.5`} disabled={pending} aria-pressed={x.isActive} aria-label={t(x.isActive ? "deactivateAria" : "activateAria", { name: x.name })} onClick={() => toggleActive(x)} data-testid="table-active-toggle">
                  {t(x.isActive ? "deactivate" : "activate")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className={`${BTN_LINE} px-2.5`}
                  aria-label={t("renameAria", { name: x.name })}
                  onClick={() => {
                    setName(x.name);
                    setNameError(null);
                    setRenaming(x);
                  }}
                >
                  {t("rename")}
                </Button>
                <Button type="button" variant="destructive" className={`${BTN} ml-auto px-2.5`} aria-label={t("deleteAria", { name: x.name })} onClick={() => setDeleting(x)}>
                  {t("delete")}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={renaming !== null} onOpenChange={(o) => (o ? null : setRenaming(null))}>
        <DialogContent data-testid="table-rename-dialog">
          <DialogHeader>
            <DialogTitle>{t("renameTitle")}</DialogTitle>
            <DialogDescription>{t("renameBody")}</DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-3"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              submitRename();
            }}
          >
            <div className="flex flex-col gap-1">
              <label htmlFor="table-name-input" className="text-base font-semibold">
                {t("nameLabel")}
              </label>
              <Input className={FIELD} id="table-name-input" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={nameError ? true : undefined} autoComplete="off" />
              {nameError ? (
                <p role="alert" className="text-sm text-destructive" data-testid="table-name-error">
                  {t(`errors.${nameError}`)}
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
        <DialogContent data-testid="table-delete-dialog">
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
