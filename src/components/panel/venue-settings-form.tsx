"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { confirmVenueLogoAction, removeVenueLogoAction, updateVenueSettingsAction } from "@/app/panel/podesavanja/actions";
import { FilePicker } from "@/components/panel/file-picker";
import { GroupPicker } from "@/components/panel/group-picker";
import { BTN_LINE, BTN_MAIN, CARD, FIELD, SECTION_TITLE } from "@/components/panel/ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { IMAGE_BUCKET, validateImageMeta } from "@/lib/menu/category-image";
import { DEFAULT_MENU_GROUP, type MenuGroup } from "@/lib/menu/groups";
import { compressImage } from "@/lib/menu/image-compress";
import { warmGuestImage } from "@/lib/guest/image-variants";
import { storedImagePath, storedImageUrl } from "@/lib/storage/stored-image";
import { createClient } from "@/lib/supabase/client";
import { uploadLogoDirect } from "@/lib/venue/logo-client";
import { BRAND_PALETTE, HEX_COLOR, VENUE_NAME_MAX, readableTextColor, type VenueSettingsErrorKey, type VenueSettingsField, type VenueSettingsResult } from "@/lib/venue/settings";
import { reportFailure } from "@/lib/report-failure-client";

type Props = { venueId: string; name: string; logoUrl: string | null; brandColor: string | null; firstGroup?: MenuGroup };

export function VenueSettingsForm({ venueId, name: initialName, logoUrl, brandColor: initialColor, firstGroup: initialGroup = DEFAULT_MENU_GROUP }: Props) {
  const t = useTranslations("PanelSettings");
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [color, setColor] = useState(initialColor ?? "");
  const [group, setGroup] = useState(initialGroup);
  const [savedGroup, setSavedGroup] = useState(initialGroup);
  const [err, setErr] = useState<{ error: VenueSettingsErrorKey; field?: VenueSettingsField } | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [pending, start] = useTransition();

  const colorValid = color === "" || HEX_COLOR.test(color);
  const preview = colorValid && color !== "" ? color : null;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      let r: VenueSettingsResult;
      try {
        r = await updateVenueSettingsAction({ name, brandColor: color, ...(group !== savedGroup && { firstMenuGroup: group }) });
      } catch (e) {
        reportFailure("venue settings: action call failed", e);
        r = { ok: false, error: "generic" };
      }
      if (r.ok) {
        setErr(null);
        setSavedGroup(group);
        toast.success(t("saved"));
      } else {
        setErr(r);
        if (!r.field) toast.error(t(`errors.${r.error}`));
      }
    });
  };

  const onLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (!file) return;
    const bad = validateImageMeta(file);
    if (bad) {
      setLogoError(t(`errors.${bad}`));
      return;
    }
    setLogoError(null);
    start(async () => {
      const supabase = createClient();
      let uploaded: string | null = null;
      const r = await uploadLogoDirect(
        {
          compress: compressImage,
          storageUpload: async (path, blob) => {
            uploaded = path;
            const u = await supabase.storage.from(IMAGE_BUCKET).upload(path, blob, { contentType: blob.type, upsert: false });
            return { error: u.error as { message?: string; statusCode?: string | number } | null };
          },
          storageRemove: async (path) => {
            const u = await supabase.storage.from(IMAGE_BUCKET).remove([path]);
            if (u.error) throw u.error;
          },
          confirm: confirmVenueLogoAction,
          readStoredLogo: async () => {
            const r = await supabase.from("venues").select("logo_url").eq("id", venueId).maybeSingle();
            if (r.error) throw new Error("read failed");
            return storedImagePath(r.data?.logo_url ?? null) ?? r.data?.logo_url ?? null;
          },
          newId: () => crypto.randomUUID(),
        },
        venueId,
        file,
      ).catch((e) => {
        reportFailure("venue logo upload threw", e);
        return { ok: false as const, error: "generic" as const };
      });
      if (r.ok) {
        toast.success(t("logoSaved"));
        router.refresh(); // i nakon oporavka (server je sačuvao, odgovor je izgubljen) pregled mora pokazati novi logo
        void warmGuestImage("logo", storedImageUrl(uploaded)); // F209 (AS-119): ne čeka se
      } else if (r.error === "imageTooLarge" || r.error === "imageBadType" || r.error === "imageRequired") setLogoError(t(`errors.${r.error}`));
      else toast.error(t(`errors.${r.error}`));
    });
  };

  const removeLogo = () => {
    start(async () => {
      const r = await removeVenueLogoAction().catch((e) => {
        reportFailure("venue settings: action call failed", e);
        return { ok: false as const, error: "generic" as const };
      });
      setConfirmRemove(false);
      if (r.ok) toast.success(t("logoRemoved"));
      else toast.error(t(`errors.${r.error}`));
    });
  };

  const nameErr = err?.field === "name" ? err.error : null;
  const colorErr = err?.field === "brandColor" ? err.error : null;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" data-testid="venue-settings">
      <form onSubmit={save} className={`${CARD} flex flex-col gap-5 p-5`} noValidate data-testid="venue-settings-form">
        <div className="flex flex-col gap-1.5">
          <Label className="text-base font-semibold" htmlFor="venue-name">{t("nameLabel")}</Label>
          <Input
            className={FIELD}
            id="venue-name"
            name="name"
            value={name}
            maxLength={VENUE_NAME_MAX + 20}
            onChange={(e) => setName(e.target.value)}
            required
            aria-invalid={nameErr ? true : undefined}
            aria-describedby={nameErr ? "venue-name-error" : undefined}
          />
          {nameErr && (
            <p id="venue-name-error" role="alert" className="text-sm text-destructive">
              {t(`errors.${nameErr}`)}
            </p>
          )}
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-base font-semibold">{t("colorLabel")}</legend>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("palette")}>
            {BRAND_PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={c}
                aria-pressed={color.toLowerCase() === c}
                data-testid={`palette-${c.slice(1)}`}
                className="size-11 rounded-full border-2 focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{ backgroundColor: c, borderColor: color.toLowerCase() === c ? "currentColor" : "transparent" }}
                onClick={() => setColor(c)}
              />
            ))}
          </div>
          <Label className="text-base" htmlFor="venue-color">{t("colorCustom")}</Label>
          <div className="flex items-center gap-2">
            <Input
              className={`${FIELD} min-w-0`}
              id="venue-color"
              name="brandColor"
              value={color}
              placeholder="#f2a534"
              onChange={(e) => setColor(e.target.value)}
              aria-invalid={colorErr ? true : undefined}
              aria-describedby={colorErr ? "venue-color-error" : undefined}
            />
            {color !== "" && (
              <Button type="button" variant="outline" className={BTN_LINE} onClick={() => setColor("")}>
                {t("colorClear")}
              </Button>
            )}
          </div>
          {(colorErr || !colorValid) && (
            <p id="venue-color-error" role="alert" className="text-sm text-destructive">
              {t("errors.colorInvalid")}
            </p>
          )}
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className="pointer-events-none w-fit rounded-full px-5 py-2.5 text-base font-bold ring-1 ring-foreground/20"
            style={{ backgroundColor: preview ?? "var(--primary)", color: readableTextColor(preview) ?? "var(--primary-foreground)" }}
            data-testid="color-preview"
          >
            {t("preview")}
          </button>
        </fieldset>

        <GroupPicker name="first-menu-group" legend={t("firstGroupLabel")} hint={t("firstGroupHint")} value={group} onChange={setGroup} />

        <Button type="submit" className={BTN_MAIN} disabled={pending}>
          {t("save")}
        </Button>
      </form>

      <section className={`${CARD} flex min-w-0 flex-col gap-3 p-5`} aria-labelledby="logo-title" data-testid="logo-section">
        <h2 id="logo-title" className={SECTION_TITLE}>
          {t("logoTitle")}
        </h2>
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt={t("logoAlt")} className="h-20 w-auto max-w-full self-start rounded-xl border object-contain p-1" data-testid="logo-current" />
        ) : (
          <p className="text-base text-muted-foreground" data-testid="logo-empty">
            {t("logoEmpty")}
          </p>
        )}
        <FilePicker id="venue-logo" buttonLabel={logoUrl ? t("logoReplace") : t("logoAdd")} onChange={onLogo} disabled={pending} />
        {logoError && (
          <p role="alert" className="text-sm text-destructive" data-testid="logo-error">
            {logoError}
          </p>
        )}
        {logoUrl && (
          <Button type="button" variant="outline" className={`${BTN_LINE} w-fit`} disabled={pending} onClick={() => setConfirmRemove(true)}>
            {t("logoRemove")}
          </Button>
        )}
      </section>

      <Dialog open={confirmRemove} onOpenChange={setConfirmRemove}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{t("logoRemoveTitle")}</DialogTitle>
            <DialogDescription>{t("logoRemoveBody")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" className={BTN_LINE} onClick={() => setConfirmRemove(false)}>
              {t("cancel")}
            </Button>
            <Button type="button" className={BTN_MAIN} disabled={pending} onClick={removeLogo} data-testid="logo-remove-confirm">
              {t("logoRemoveConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
