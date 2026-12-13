import { LocaleSwitcher } from "@/components/locale-switcher";

/** Zaglavlje svih panela (superadmin, vlasnik, osoblje) sa prekidačem jezika. */
export function PanelLanguageSwitch() {
  return (
    <header className="flex justify-end p-2" data-testid="panel-header">
      <LocaleSwitcher />
    </header>
  );
}
