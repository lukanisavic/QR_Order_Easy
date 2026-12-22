/** Navigacija landing stranice: ključ poruke + ruta. Čista funkcija radi testiranja. */
export const LANDING_ROUTES = { login: "/prijava", register: "/registracija" } as const;

export const LANDING_NAV = [
  { key: "login", href: LANDING_ROUTES.login },
  { key: "register", href: LANDING_ROUTES.register },
] as const;
