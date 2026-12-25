/** Navigacija landing stranice: ključ poruke + ruta. Čista funkcija radi testiranja. */
export const LANDING_ROUTES = { login: "/prijava", register: "/registracija" } as const;

export const LANDING_NAV = [
  { key: "login", href: LANDING_ROUTES.login },
  { key: "register", href: LANDING_ROUTES.register },
] as const;

/** Sekcije u zaglavlju (AS-193); ključ poruke + sidro. */
export const LANDING_SECTIONS = [
  { key: "how", href: "#how-it-works" },
  { key: "features", href: "#features" },
  { key: "pricing", href: "#pricing" },
  { key: "faq", href: "#faq" },
  { key: "contact", href: "#contact" },
] as const;
