"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { LanguageToggle } from "./language-toggle";
import { CONTAINER, CTA } from "./styles";

type Item = { href: string; label: string };

/** Od 960px sve stavke su u jednom redu; ispod toga se otvaraju dugmetom menija. */
export function LandingNav({ label, menuLabel, switchLabel, sections, auth }: {
  label: string;
  menuLabel: string;
  switchLabel: string;
  sections: Item[];
  auth: (Item & { key: "login" | "register" })[];
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);
  const shown = open ? "flex" : "hidden";

  return (
    <nav
      aria-label={label}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          close();
          button.current?.focus();
        }
      }}
      className={`${CONTAINER} flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1.5 py-2.5 max-[359px]:px-4 min-[960px]:gap-x-4 min-[1100px]:gap-x-[26px]`}
    >
      <Link href="/" className="order-1 inline-flex min-h-11 items-center rounded-lg">
        <Logo variant="light" />
      </Link>
      <div className="order-2 flex items-center gap-2.5 min-[960px]:order-4 min-[960px]:-ml-1.5 min-[1100px]:-ml-4">
        <LanguageToggle label={switchLabel} />
        <button
          ref={button}
          type="button"
          data-menu-button
          aria-label={menuLabel}
          aria-expanded={open}
          aria-controls="landing-menu landing-menu-auth"
          onClick={() => setOpen((v) => !v)}
          className="flex h-[46px] w-12 cursor-pointer items-center justify-center rounded-xl bg-brand-navy text-white min-[960px]:hidden"
        >
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M4 7H20M4 12H20M4 17H20" />
          </svg>
        </button>
      </div>
      <ul
        id="landing-menu"
        data-landing-menu
        className={`${shown} order-3 basis-full flex-col border-t border-brand-line pt-2 min-[960px]:order-2 min-[960px]:mx-auto min-[960px]:flex min-[960px]:basis-auto min-[960px]:flex-row min-[960px]:gap-x-3 min-[960px]:border-0 min-[960px]:pt-0 min-[1100px]:gap-x-[26px]`}
      >
        {sections.map((s) => (
          <li key={s.href} className="flex">
            <a href={s.href} onClick={close} className="flex min-h-12 min-w-11 flex-1 items-center rounded-lg text-[16px] font-medium min-[960px]:justify-center">
              {s.label}
            </a>
          </li>
        ))}
      </ul>
      <div
        id="landing-menu-auth"
        data-landing-menu
        className={`${shown} order-4 basis-full flex-col items-start gap-1 pb-2 min-[960px]:order-3 min-[960px]:flex min-[960px]:basis-auto min-[960px]:flex-row min-[960px]:items-center min-[960px]:gap-2.5 min-[960px]:pb-0`}
      >
        {auth.map((a) => (
          <Link
            key={a.key}
            href={a.href}
            onClick={close}
            className={
              a.key === "register"
                ? `${CTA} min-h-[46px]! rounded-xl! px-[18px]! text-[16px]!`
                : "flex min-h-12 min-w-11 items-center justify-center rounded-lg text-[16px] font-semibold min-[960px]:px-2"
            }
          >
            {a.label}
          </Link>
        ))}
      </div>
      <noscript>
        <style>{"[data-landing-menu]{display:flex!important}[data-menu-button]{display:none!important}"}</style>
      </noscript>
    </nav>
  );
}
