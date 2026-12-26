"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { BTN, BTN_LINE } from "@/components/panel/ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { ContactMessageResult } from "@/lib/admin/contact-messages";
import { reportFailure } from "@/lib/report-failure-client";

export type ChangeMessageFn = (input: { id: string; action: "markRead" | "markUnread" | "delete" }) => Promise<ContactMessageResult>;

export function ContactMessageActions({ id, isRead, change }: { id: string; isRead: boolean; change: ChangeMessageFn }) {
  const t = useTranslations("AdminMessages");
  const [pending, start] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const run = (action: "markRead" | "markUnread" | "delete") =>
    start(async () => {
      let r: ContactMessageResult;
      try {
        r = await change({ id, action });
      } catch (e) {
        reportFailure("admin: action call failed", e);
        r = { ok: false, error: "generic" };
      }
      if (r.ok) toast.success(t(action === "delete" ? "deleted" : "updated"));
      else toast.error(t(`errors.${r.error}`));
      setConfirmOpen(false);
    });

  return (
    <div className="flex flex-wrap gap-2" data-testid="message-actions">
      <Button type="button" variant="outline" className={BTN_LINE} disabled={pending} onClick={() => run(isRead ? "markUnread" : "markRead")}>
        {isRead ? t("markUnread") : t("markRead")}
      </Button>
      <Button type="button" variant="destructive" className={BTN} disabled={pending} onClick={() => setConfirmOpen(true)}>
        {t("delete")}
      </Button>
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent data-testid="delete-message-dialog">
          <DialogHeader>
            <DialogTitle>{t("deleteTitle")}</DialogTitle>
            <DialogDescription>{t("deleteBody")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" className={BTN_LINE} />}>{t("cancel")}</DialogClose>
            <Button type="button" variant="destructive" className={BTN} disabled={pending} onClick={() => run("delete")}>
              {t("deleteConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
