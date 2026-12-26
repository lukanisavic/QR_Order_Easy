import { Logo } from "@/components/brand/logo";
import { LocaleSwitcher } from "@/components/locale-switcher";

/** Tamnoplavo zaglavlje panela osoblja i superadmina sa logom (AS-192) i prekidačem jezika. */
export function PanelLanguageSwitch() {
  return (
    <header
      // na telefonu stoji pri vrhu, a od md naviše je vrh bočne trake
      className="on-navy sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 bg-sidebar px-4 py-2.5 md:static md:flex-col md:items-start md:gap-4 md:px-[22px] md:pt-[22px] md:pb-6"
      data-testid="panel-header"
    >
      <Logo variant="dark" size={42} />
      <LocaleSwitcher />
    </header>
  );
}
