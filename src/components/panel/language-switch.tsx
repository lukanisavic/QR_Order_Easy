import { Logo } from "@/components/brand/logo";
import { LocaleSwitcher } from "@/components/locale-switcher";

/** Zaglavlje svih panela (superadmin, vlasnik, osoblje) sa logom (AS-192) i prekidačem jezika. */
export function PanelLanguageSwitch() {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-2" data-testid="panel-header">
      <Logo variant="dark" size={42} />
      <LocaleSwitcher />
    </header>
  );
}
