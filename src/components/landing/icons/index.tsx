import { IconBase, type LandingIconProps } from "./icon-base";

export type { LandingIconProps };

export function QrIcon(p: LandingIconProps) {
  return (
    <IconBase name="qr" {...p}>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M14 14h3v3h-3zM20 14v1M14 20h1M18 20h3v-2" />
    </IconBase>
  );
}

export function CartIcon(p: LandingIconProps) {
  return (
    <IconBase name="cart" {...p}>
      <path d="M3 4h2.5l2 11h10l2-8H6.5" />
      <circle cx="9" cy="19" r="1.25" />
      <circle cx="17" cy="19" r="1.25" />
    </IconBase>
  );
}

export function BellIcon(p: LandingIconProps) {
  return (
    <IconBase name="bell" {...p}>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
      <path d="M10 21h4" />
    </IconBase>
  );
}

export function ClockIcon(p: LandingIconProps) {
  return (
    <IconBase name="clock" {...p}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </IconBase>
  );
}

export function ChartIcon(p: LandingIconProps) {
  return (
    <IconBase name="chart" {...p}>
      <path d="M4 4v16h16" />
      <path d="M8 16v-4M12 16V8M16 16v-6" />
    </IconBase>
  );
}

export function StaffIcon(p: LandingIconProps) {
  return (
    <IconBase name="staff" {...p}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
      <path d="M16 5a3 3 0 0 1 0 6M18.5 14.5A6 6 0 0 1 21.5 20" />
    </IconBase>
  );
}

export function MenuIcon(p: LandingIconProps) {
  return (
    <IconBase name="menu" {...p}>
      <path d="M5 3h11l3 3v15H5z" />
      <path d="M8 9h8M8 13h8M8 17h5" />
    </IconBase>
  );
}

export const LANDING_ICONS = {
  qr: QrIcon,
  cart: CartIcon,
  bell: BellIcon,
  clock: ClockIcon,
  chart: ChartIcon,
  staff: StaffIcon,
  menu: MenuIcon,
} as const;

export type LandingIconName = keyof typeof LANDING_ICONS;

export function InstagramIcon(p: LandingIconProps) {
  return (
    <IconBase name="instagram" {...p}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.25" cy="6.75" r="0.75" />
    </IconBase>
  );
}

export function WhatsappIcon(p: LandingIconProps) {
  return (
    <IconBase name="whatsapp" {...p}>
      <path d="M4 20l1.2-4A8 8 0 1 1 8 18.8z" />
      <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-.8.8c-.8-.4-1.6-1.2-2-2l.8-.8-1-2z" />
    </IconBase>
  );
}

export function ViberIcon(p: LandingIconProps) {
  return (
    <IconBase name="viber" {...p}>
      <path d="M5 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6l-4 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
      <path d="M9 8.5c0 3 1.5 4.5 4.5 4.5l.8-1-1.5-1-.6.6c-.6-.3-1.1-.8-1.4-1.4l.6-.6-1-1.5z" />
    </IconBase>
  );
}
