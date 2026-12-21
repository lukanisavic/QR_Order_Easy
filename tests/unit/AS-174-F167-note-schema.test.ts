// @vitest-environment node
// F167 (M6 FU-4 i): napomena se prije slanja čisti od NUL i usamljenih surogata, a dužina se mjeri poslije trim-a (kao u bazi).
import { describe, expect, it } from "vitest";
import { noteSchema, stripUnstorable, validateSubmitInput } from "@/lib/guest/order";

const U = "11111111-1111-4111-8111-111111111111";
const base = { token: "t".repeat(22), deviceToken: "dev-12345678", items: [{ productId: U, quantity: 1 }] };

describe("F167 noteSchema", () => {
  it("test_AS_174_nul_and_lone_surrogates_are_stripped_and_valid_pairs_kept", () => {
    expect(stripUnstorable("a\u0000b")).toBe("ab");
    expect(stripUnstorable("x\uD800y")).toBe("xy"); // usamljeni visoki
    expect(stripUnstorable("x\uDC00y")).toBe("xy"); // usamljeni niski
    expect(stripUnstorable("😀č")).toBe("😀č"); // ispravan par ostaje
    expect(noteSchema.parse("ab\u0000\uD83Dc")).toBe("abc");
    const r = validateSubmitInput({ ...base, note: "ok\u0000\uDE00!", items: [{ productId: U, quantity: 1, note: "n\uD800" }] });
    expect(r).toMatchObject({ ok: true, data: { note: "ok!", items: [{ note: "n" }] } });
  });

  it("test_AS_174_removed_characters_do_not_count_toward_the_200_limit", () => {
    expect(validateSubmitInput({ ...base, note: "a".repeat(200) + "\u0000\u0000\uD800" }).ok).toBe(true);
    expect(validateSubmitInput({ ...base, note: "a".repeat(201) + "\u0000" })).toEqual({ ok: false, error: "note_too_long" });
  });

  it("test_AS_174_length_is_measured_after_trim_for_general_and_item_notes", () => {
    const padded = "  \t" + "a".repeat(200) + "   ";
    expect(validateSubmitInput({ ...base, note: padded }).ok).toBe(true);
    expect(validateSubmitInput({ ...base, items: [{ productId: U, quantity: 1, note: padded }] }).ok).toBe(true);
    const tooLong = "  " + "a".repeat(201) + "  ";
    expect(validateSubmitInput({ ...base, note: tooLong })).toEqual({ ok: false, error: "note_too_long" });
    expect(validateSubmitInput({ ...base, items: [{ productId: U, quantity: 1, note: tooLong }] })).toEqual({ ok: false, error: "note_too_long" });
  });

  it("test_AS_174_emoji_still_count_as_one_character", () => {
    expect(validateSubmitInput({ ...base, note: "😀".repeat(200) }).ok).toBe(true);
    expect(validateSubmitInput({ ...base, note: "😀".repeat(201) })).toEqual({ ok: false, error: "note_too_long" });
  });
});
