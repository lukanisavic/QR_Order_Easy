/**
 * F218: okvir panela osoblja (AS-207). Od md naviše tamnoplava bočna traka (logo, jezik, navigacija, ko je prijavljen);
 * na telefonu zaglavlje sa logom i navigacija na dnu. Jedan DOM: logo, jezik i navigacija postoje samo jednom.
 */
import { PanelLanguageSwitch } from "@/components/panel/language-switch";
import { BodyTheme } from "@/components/staff/body-theme";
import { StaffNav } from "@/components/staff/staff-nav";
import type { StaffIdentity } from "@/lib/staff/identity";
import { STAFF_BASE } from "@/lib/staff/nav";

export function StaffFrame({ identity = null, children }: { identity?: StaffIdentity | null; children: React.ReactNode }) {
  return (
    <div className="theme-brand flex flex-1 flex-col md:flex-row md:bg-[linear-gradient(to_right,var(--color-brand-navy)_236px,var(--color-brand-bg)_236px)]!" data-testid="staff-frame">
      <BodyTheme />
      <aside className="contents md:sticky md:top-0 md:flex md:h-dvh md:w-[236px] md:shrink-0 md:flex-col md:overflow-y-auto md:bg-sidebar md:text-sidebar-foreground">
        <PanelLanguageSwitch variant="staff" />
        <StaffNav base={STAFF_BASE} />
        {identity && (
          <div className="mt-auto hidden border-t border-sidebar-border px-6 py-4 md:block" data-testid="staff-identity">
            <p className="text-[17px] font-semibold [overflow-wrap:anywhere]">{identity.username}</p>
            {identity.venueName && <p className="text-[15px] text-brand-navy-muted [overflow-wrap:anywhere]">{identity.venueName}</p>}
          </div>
        )}
      </aside>
      {/* donji razmak: traka na dnu telefona ne smije pokriti posljednje dugme */}
      <div className="relative flex min-w-0 flex-1 flex-col pb-[calc(92px+env(safe-area-inset-bottom))] md:pb-0">{children}</div>
    </div>
  );
}
