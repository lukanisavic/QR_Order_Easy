import { describe, expect, it } from "vitest";
import { validateRegister } from "@/lib/auth/register-schema";

const good = { username: "Pera.Kafe_1", email: " Pera@Example.com ", password: "12345678", venueName: " Kafe Pera " };

describe("registracija: zod šema", () => {
  it("test_AS_024_valid_input_normalizes_username_lowercase_and_trims", () => {
    const r = validateRegister(good);
    expect(r).toEqual({
      ok: true,
      data: { username: "pera.kafe_1", email: "pera@example.com", password: "12345678", venueName: "Kafe Pera" },
    });
  });
  it("test_AS_027_password_shorter_than_8_is_rejected_with_message_key", () => {
    expect(validateRegister({ ...good, password: "1234567" })).toEqual({ ok: false, error: "passwordShort", field: "password" });
    expect(validateRegister({ ...good, password: "" })).toMatchObject({ ok: false, error: "passwordShort" });
  });
  it("test_AS_027_password_of_exactly_8_is_accepted", () => {
    expect(validateRegister({ ...good, password: "12345678" }).ok).toBe(true);
  });
  it("test_AS_024_invalid_username_email_venue_and_long_password_rejected", () => {
    expect(validateRegister({ ...good, username: "ab" })).toMatchObject({ error: "usernameInvalid", field: "username" });
    expect(validateRegister({ ...good, username: "bad name" })).toMatchObject({ error: "usernameInvalid" });
    expect(validateRegister({ ...good, email: "nije-email" })).toMatchObject({ error: "emailInvalid", field: "email" });
    expect(validateRegister({ ...good, venueName: "x" })).toMatchObject({ error: "venueNameInvalid", field: "venueName" });
    expect(validateRegister({ ...good, venueName: "x".repeat(61) })).toMatchObject({ error: "venueNameInvalid" });
    expect(validateRegister({ ...good, password: "x".repeat(73) })).toMatchObject({ error: "passwordLong" });
  });
  it("test_AS_024_non_object_input_is_rejected_without_throwing", () => {
    expect(validateRegister(null)).toMatchObject({ ok: false });
    expect(validateRegister({ username: 5 })).toMatchObject({ ok: false });
  });
});

describe("lozinka se mjeri u bajtovima (FU-8)", () => {
  it("test_AS_027_72_bytes_ok_73_bytes_rejected_with_passwordLong_even_if_fewer_than_72_chars", () => {
    const base = { username: "pera", email: "p@x.com", venueName: "Kafe" };
    const ok = "č".repeat(36); // 72 bajta, 36 znakova
    const tooLong = "č".repeat(37); // 74 bajta, 37 znakova
    expect(validateRegister({ ...base, password: ok }).ok).toBe(true);
    expect(validateRegister({ ...base, password: tooLong })).toEqual({ ok: false, error: "passwordLong", field: "password" });
  });
});

describe("rezervisani domen osoblja (F177 FU-8)", () => {
  const base = { username: "pera", password: "12345678", venueName: "Kafe" };
  it("test_AS_144_email_in_staff_domain_is_rejected_case_insensitively_with_emailReserved", () => {
    for (const email of ["x@staff.qr-order-easy.invalid", "X@STAFF.QR-Order-Easy.INVALID", "  konobar@Staff.qr-order-easy.invalid "]) {
      expect(validateRegister({ ...base, email })).toEqual({ ok: false, error: "emailReserved", field: "email" });
    }
  });
  it("test_AS_144_similar_but_different_domains_are_still_accepted", () => {
    expect(validateRegister({ ...base, email: "x@notstaff.qr-order-easy.invalid" }).ok).toBe(true);
    expect(validateRegister({ ...base, email: "x@staff.qr-order-easy.invalid.com" }).ok).toBe(true);
  });
});
