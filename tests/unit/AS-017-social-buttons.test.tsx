import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { resolveAsync } from "../helpers/resolve-async";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";
import { buildSocialLinks } from "@/lib/landing/social";

let current: Record<string, unknown> = sr;
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: string) => (k: string) =>
    k.split(".").reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], current[ns]) as string,
}));

import { SocialButtons } from "@/components/landing/social-buttons";

async function renderSection(locale: "sr" | "en" = "sr") {
  current = locale === "sr" ? sr : en;
  render(await resolveAsync(await SocialButtons()));
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_CONTACT_PHONE", "+387 61 123 456");
  vi.stubEnv("NEXT_PUBLIC_INSTAGRAM_URL", "https://instagram.com/qrordereasy");
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("social buttons", () => {
  it("test_AS_017_instagram_button_opens_platform_profile", async () => {
    await renderSection();
    const a = screen.getByTestId("social-instagram");
    expect(a.getAttribute("href")).toBe("https://instagram.com/qrordereasy");
    expect(a.getAttribute("target")).toBe("_blank");
    expect(a.getAttribute("rel")).toContain("noopener");
  });

  it("test_AS_018_whatsapp_button_opens_chat_with_platform_number", async () => {
    await renderSection();
    expect(screen.getByTestId("social-whatsapp").getAttribute("href")).toBe("https://wa.me/38761123456");
  });

  it("test_AS_019_viber_button_opens_chat_with_platform_number", async () => {
    await renderSection();
    expect(screen.getByTestId("social-viber").getAttribute("href")).toBe("viber://chat?number=%2B38761123456");
  });

  it("test_AS_017_AS_018_AS_019_buttons_have_localized_accessible_names", async () => {
    await renderSection("en");
    expect(screen.getByTestId("social-whatsapp").getAttribute("aria-label")).toBe("Open a WhatsApp chat with us");
    cleanup();
    await renderSection("sr");
    expect(screen.getByTestId("social-whatsapp").getAttribute("aria-label")).toBe("Otvori WhatsApp razgovor");
  });

  it("test_AS_017_missing_config_hides_buttons_not_invented", async () => {
    vi.stubEnv("NEXT_PUBLIC_CONTACT_PHONE", "");
    vi.stubEnv("NEXT_PUBLIC_INSTAGRAM_URL", "");
    await renderSection();
    expect(screen.queryByTestId("social-instagram")).toBeNull();
    expect(screen.queryByTestId("social-whatsapp")).toBeNull();
    expect(screen.queryByTestId("social-viber")).toBeNull();
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("test_AS_018_phone_only_shows_whatsapp_and_viber_but_not_instagram", () => {
    const l = buildSocialLinks({ instagramUrl: "", whatsappUrl: "https://wa.me/1", viberUrl: "viber://chat?number=%2B1" });
    expect(l.map((x) => x.key)).toEqual(["whatsapp", "viber"]);
  });

  it("test_AS_019_side_effect_only_social_section_rendered_no_forms", async () => {
    await renderSection();
    expect(document.querySelectorAll("form, input, button")).toHaveLength(0);
    expect(screen.getAllByRole("link")).toHaveLength(3);
  });
});

import { normalizeInstagram, phoneDigits, whatsappLink, viberLink } from "@/config/site";
import { missingSocialEnv, warnIfSocialMisconfigured } from "@/lib/email/env-check";

describe("F182 hardening", () => {
  it("test_AS_017_instagram_accepts_handle_at_handle_and_full_url", () => {
    for (const v of ["qrorder.easy", "@qrorder.easy", "https://instagram.com/qrorder.easy", "http://www.instagram.com/qrorder.easy/", "instagram.com/qrorder.easy?igsh=abc"]) {
      expect(normalizeInstagram(v)).toBe("https://instagram.com/qrorder.easy");
    }
  });
  it("test_AS_017_instagram_rejects_foreign_or_malformed_values", () => {
    for (const v of ["", "javascript:alert(1)", "https://evil.com/x", "https://instagram.com.evil.com/x", "a b", "https://instagram.com/a/b", "@", "x".repeat(31)]) {
      expect(normalizeInstagram(v)).toBe("");
    }
  });
  it("test_AS_018_AS_019_phone_00_prefix_is_international", () => {
    expect(phoneDigits("00387 61 123 456")).toBe("38761123456");
    expect(whatsappLink("00387 61 123 456")).toBe("https://wa.me/38761123456");
    expect(viberLink("00387 61 123 456")).toBe("viber://chat?number=%2B38761123456");
  });
  it("test_AS_018_AS_019_local_number_is_rejected_not_published", () => {
    expect(phoneDigits("061 123 456")).toBe("");
    expect(whatsappLink("061123456")).toBe("");
    expect(viberLink("061123456")).toBe("");
  });
  it("test_AS_017_instagram_rejects_reserved_paths_and_dotted_edges", () => {
    for (const v of ["p", "reel", "reels", "explore", "accounts", "stories", "tv", "Explore", "https://instagram.com/p", "instagram.com/reel/", "@stories", ".abc", "abc.", "@.abc", "https://instagram.com/abc."]) {
      expect(normalizeInstagram(v), v).toBe("");
    }
    expect(normalizeInstagram("pizza")).toBe("https://instagram.com/pizza"); // samo tačno rezervisane riječi
  });
  it("test_AS_018_AS_019_trunk_zero_is_stripped_digits_are_8_to_15_and_letters_rejected", () => {
    expect(phoneDigits("+382 (0)67 123 456")).toBe("38267123456");
    expect(phoneDigits("00382 (0) 67 123 456")).toBe("38267123456");
    expect(phoneDigits("+1234567")).toBe(""); // 7 cifara
    expect(phoneDigits("+12345678")).toBe("12345678"); // 8 cifara
    expect(phoneDigits("+123456789012345")).toBe("123456789012345"); // 15 cifara
    expect(phoneDigits("+1234567890123456")).toBe(""); // 16 cifara
    expect(phoneDigits("+382 67 123 abc")).toBe("");
    expect(phoneDigits("+382 67 123 456 ext 5")).toBe("");
    expect(whatsappLink("+1234567")).toBe("");
  });
  it("test_AS_017_AS_018_AS_019_production_env_check_names_social_vars", () => {
    expect(missingSocialEnv({})).toEqual(["NEXT_PUBLIC_INSTAGRAM_URL", "NEXT_PUBLIC_CONTACT_PHONE"]);
    expect(missingSocialEnv({ NEXT_PUBLIC_INSTAGRAM_URL: "@qrordereasy", NEXT_PUBLIC_CONTACT_PHONE: "+387 61 123 456" })).toEqual([]);
    // postavljeno ali neispravno = nedostaje (provjera ide na normalizovanim vrijednostima)
    expect(missingSocialEnv({ NEXT_PUBLIC_INSTAGRAM_URL: "https://instagram.com/p", NEXT_PUBLIC_CONTACT_PHONE: "061 123 456" })).toEqual(["NEXT_PUBLIC_INSTAGRAM_URL", "NEXT_PUBLIC_CONTACT_PHONE"]);
    expect(missingSocialEnv({ NEXT_PUBLIC_INSTAGRAM_URL: "   ", NEXT_PUBLIC_CONTACT_PHONE: "+1" })).toEqual(["NEXT_PUBLIC_INSTAGRAM_URL", "NEXT_PUBLIC_CONTACT_PHONE"]);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    warnIfSocialMisconfigured({ NODE_ENV: "development" });
    expect(warn).not.toHaveBeenCalled();
    warnIfSocialMisconfigured({ NODE_ENV: "production" });
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
