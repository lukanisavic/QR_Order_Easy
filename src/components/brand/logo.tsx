/**
 * AS-192: logo „QR Order Easy“ (uglovi, tri QR oznake, poklopac i naziv), prema missions/.../design/Logo.dc.html.
 * Bez "use client": radi i u serverskim i u klijentskim komponentama; nema id-eva pa se smije ponoviti na stranici.
 */
export type LogoVariant = "light" | "dark";

export type LogoProps = {
  /** "light" = na svijetloj pozadini (tamnoplavi znak), "dark" = na tamnoj pozadini (bijeli znak). */
  variant?: LogoVariant;
  /** Stranica znaka u px; razmak i slova naziva se računaju iz nje. */
  size?: number;
  className?: string;
};

export const LOGO_NAME = "QR Order Easy";

const ORANGE = "#F2A01E";
// ink = znak i slova; paper = boja pozadine (usjek na poklopcu); easy = riječ „Easy“ (tamnija narandžasta na svijetlom)
const COLORS: Record<LogoVariant, { ink: string; paper: string; easy: string }> = {
  light: { ink: "#0E1726", paper: "#EFF1F5", easy: "#D97F00" },
  dark: { ink: "#FFFFFF", paper: "#0E1726", easy: ORANGE },
};

export function LogoMark({ variant = "light", size = 50 }: Omit<LogoProps, "className">) {
  const { ink, paper } = COLORS[variant];
  return (
    <svg role="img" aria-label={LOGO_NAME} width={size} height={size} viewBox="0 0 100 100" className="block shrink-0">
      <path d="M8 30V18A10 10 0 0 1 18 8H30M70 8H82A10 10 0 0 1 92 18V30M8 66V80A10 10 0 0 0 18 90H28" stroke={ORANGE} strokeWidth="6" strokeLinecap="round" fill="none" />
      <g fill={ink}>
        <path fillRule="evenodd" d="M22 19H38A3 3 0 0 1 41 22V38A3 3 0 0 1 38 41H22A3 3 0 0 1 19 38V22A3 3 0 0 1 22 19ZM24 24V36H36V24Z" />
        <path d="M27.5 27.5H32.5V32.5H27.5Z" />
        <path fillRule="evenodd" d="M62 19H78A3 3 0 0 1 81 22V38A3 3 0 0 1 78 41H62A3 3 0 0 1 59 38V22A3 3 0 0 1 62 19ZM64 24V36H76V24Z" />
        <path d="M67.5 27.5H72.5V32.5H67.5Z" />
        <path fillRule="evenodd" d="M22 57H38A3 3 0 0 1 41 60V76A3 3 0 0 1 38 79H22A3 3 0 0 1 19 76V60A3 3 0 0 1 22 57ZM24 62V74H36V62Z" />
        <path d="M27.5 65.5H32.5V70.5H27.5Z" />
        <path d="M45 19H50V24H45ZM50 25H55V31H50ZM45 33H50V41H45ZM19 46H25V51H19ZM30 46H41V51H30ZM45 46H50V56H45ZM54 45H60V50H54ZM65 46H71V51H65ZM76 45H81V51H76Z" />
      </g>
      <g fill={ink}>
        <circle cx="67" cy="58.5" r="4" />
        <path d="M46 84C46 71 55 63 67 63C79 63 88 71 88 84Z" />
        <rect x="40" y="86.5" width="54" height="5.5" rx="2.75" />
      </g>
      <path d="M53 79C54.5 73.5 57.5 70 62 68.5" stroke={paper} strokeWidth="2.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Logo({ variant = "light", size = 50, className = "" }: LogoProps) {
  const { ink, easy } = COLORS[variant];
  return (
    <span
      data-testid="logo"
      data-variant={variant}
      className={`inline-flex items-center font-bold leading-[0.95] tracking-[-0.02em] ${className}`}
      style={{ gap: Math.round(size * 0.14), color: ink }}
    >
      <LogoMark variant={variant} size={size} />
      {/* naziv je već u aria-label znaka, da ga čitač ekrana ne ponavlja */}
      <span aria-hidden="true" className="whitespace-nowrap" style={{ fontSize: Math.round(size * 0.44) }}>
        QR Order
        <br />
        <span className="inline-block -skew-x-10" style={{ color: easy }}>Easy</span>
      </span>
    </span>
  );
}
