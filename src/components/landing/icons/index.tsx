import { IconBase, type LandingIconProps } from "./icon-base";

export type { LandingIconProps };

export function QrIcon(p: LandingIconProps) {
  return (
    <IconBase name="qr" {...p}>
      <path d="M4 4H10V10H4ZM14 4H20V10H14ZM4 14H10V20H4ZM14 14H16V16M20 14V17M14 20H17M20 20V20.01" />
    </IconBase>
  );
}

export function CartIcon(p: LandingIconProps) {
  return (
    <IconBase name="cart" {...p}>
      <path d="M3 4H5L7.5 15H18L20.5 7H6M9 19.5V19.51M17 19.5V19.51" />
    </IconBase>
  );
}

export function BellIcon(p: LandingIconProps) {
  return (
    <IconBase name="bell" {...p}>
      <path d="M6 17V11C6 7.5 8.5 5 12 5C15.5 5 18 7.5 18 11V17M4 17H20M10.5 20H13.5M12 5V3.5" />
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
      <path d="M4 20H20M7 20V12M12 20V6M17 20V15" />
    </IconBase>
  );
}

export function StaffIcon(p: LandingIconProps) {
  return (
    <IconBase name="staff" {...p}>
      <path d="M9 11A3.2 3.2 0 1 0 9 4.6A3.2 3.2 0 0 0 9 11ZM3 20C3 16 5.5 14 9 14C12.5 14 15 16 15 20M16 5A3 3 0 0 1 16 11M17.5 14.3C20 15 21 17 21 20" />
    </IconBase>
  );
}

export function MenuIcon(p: LandingIconProps) {
  return (
    <IconBase name="menu" {...p}>
      <path d="M5 4H19V20H5ZM9 8H15M9 12H15M9 16H13" />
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

export function MailIcon(p: LandingIconProps) {
  return (
    <IconBase name="mail" {...p}>
      <path d="M3 6H21V18H3ZM3 7L12 13.5L21 7" />
    </IconBase>
  );
}

export function PhoneIcon(p: LandingIconProps) {
  return (
    <IconBase name="phone" {...p}>
      <path d="M5 4H9L10.5 8.5L8 10C9 12.5 11.5 15 14 16L15.5 13.5L20 15V19C20 19.6 19.6 20 19 20C11 20 4 13 4 5C4 4.4 4.4 4 5 4Z" />
    </IconBase>
  );
}

export function InstagramIcon(p: LandingIconProps) {
  return (
    <IconBase name="instagram" {...p}>
      <path d="M8 3.5H16C18.5 3.5 20.5 5.5 20.5 8V16C20.5 18.5 18.5 20.5 16 20.5H8C5.5 20.5 3.5 18.5 3.5 16V8C3.5 5.5 5.5 3.5 8 3.5ZM12 8.2A3.8 3.8 0 1 0 12 15.8A3.8 3.8 0 0 0 12 8.2ZM17 7V7.01" />
    </IconBase>
  );
}

export function WhatsappIcon(p: LandingIconProps) {
  return (
    <IconBase name="whatsapp" {...p}>
      <path d="M4 20L5.2 16A8 8 0 1 1 8.3 19ZM9 8.5C8.7 11.5 12 15 15.2 15L16 13.3L14 12.3L13 13.2C12 12.8 11.2 12 10.8 11L11.7 10L10.8 8Z" />
    </IconBase>
  );
}
