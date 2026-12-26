/**
 * F219: okvir panela vlasnika (AS-207, AS-192): tamnoplava bočna traka (telefon: zaglavlje i „Meni“), svijetla stranica.
 * BodyTheme daje istu temu dijalozima i obavijestima (portali u body).
 */
import { Logo } from "@/components/brand/logo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { PanelSidebar } from "@/components/panel/sidebar";
import { BodyTheme } from "@/components/staff/body-theme";
import { fetchActiveOrderCount } from "@/lib/panel/active-count";
import { fetchStaffIdentity } from "@/lib/staff/identity";

export async function OwnerFrame({ venueId, banner, children }: { venueId?: string; banner?: React.ReactNode; children: React.ReactNode }) {
  const [identity, count] = await Promise.all([fetchStaffIdentity(), venueId ? fetchActiveOrderCount(venueId) : 0]);
  return (
    <div className="theme-brand flex flex-1 flex-col md:flex-row md:bg-[linear-gradient(to_right,var(--color-brand-navy)_236px,var(--color-brand-bg)_236px)]!" data-testid="owner-frame">
      <BodyTheme />
      <PanelSidebar
        identity={identity}
        venueId={venueId}
        initialCount={count}
        brand={
          <>
            <Logo variant="dark" size={42} />
            <LocaleSwitcher compact />
          </>
        }
      />
      <div className="relative flex min-w-0 flex-1 flex-col">
        {banner}
        {children}
      </div>
    </div>
  );
}
