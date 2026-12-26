"use client";

import { CheckIcon, GlassWaterIcon, UtensilsIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { MENU_GROUPS, type MenuGroup } from "@/lib/menu/groups";

export function GroupIcon({ group, className }: { group: MenuGroup; className?: string }) {
  const Icon = group === "hrana" ? UtensilsIcon : GlassWaterIcon;
  return <Icon aria-hidden="true" className={className} />;
}

type Props = { name: string; legend: string; hint?: string; value: MenuGroup; onChange: (group: MenuGroup) => void };

/** F214 (AS-198/AS-200): dva velika izbora Piće / Hrana. Pravi radio dugmići, pa rade i strelice na tastaturi. */
export function GroupPicker({ name, legend, hint, value, onChange }: Props) {
  const t = useTranslations("MenuGroups");
  return (
    <fieldset className="flex flex-col gap-2" data-testid={name}>
      <legend className="mb-2 text-base font-semibold">{legend}</legend>
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
      <div className="grid grid-cols-2 gap-3">
        {MENU_GROUPS.map((g) => (
          <label
            key={g}
            className="relative flex min-h-16 cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-input bg-card px-3 text-lg font-semibold text-card-foreground has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background"
          >
            <input type="radio" name={name} value={g} checked={value === g} onChange={() => onChange(g)} className="sr-only" />
            <GroupIcon group={g} className="size-6 shrink-0" />
            <span>{t(g)}</span>
            {value === g ? <CheckIcon aria-hidden="true" className="size-5 shrink-0" /> : null}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
