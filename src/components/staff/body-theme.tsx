"use client";
/**
 * F218: stavlja svijetlu temu (.theme-brand) na body dok je ekran osoblja prikazan, da je dobiju i portali
 * (dijalozi) i Toaster. Efekat se uklanja i kad ruter samo sakrije stranicu (Activity), pa tema ne curi dalje.
 */
import { useLayoutEffect } from "react";

export function BodyTheme() {
  useLayoutEffect(() => {
    document.body.classList.add("theme-brand");
    return () => document.body.classList.remove("theme-brand");
  }, []);
  return null;
}
