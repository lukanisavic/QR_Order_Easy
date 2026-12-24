// @vitest-environment node
// F167 (M6 FU-4 i): napomena se prije slanja čisti od NUL i usamljenih surogata, a dužina se mjeri poslije trim-a (kao u bazi).
import { describe, expect, it } from "vitest";
import { stripUnstorable, trimNote } from "@/lib/guest/order";
import { noteSchema, validateSubmitInput } from "@/lib/guest/order-schema";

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

  // F155 (FU-A): isti trim kao baza (private.trim_note), pa napomena od 200 znakova sa novim redom/tabom/NBSP na kraju prolazi.
  it("test_AS_174_trim_covers_newline_tab_nbsp_and_zero_width_at_both_edges", () => {
    expect(trimNote("\n\t\u00a0\u200b" + "a b" + "\u2060\r\n ")).toBe("a b");
    expect(trimNote("a\nb")).toBe("a\nb"); // unutrašnji novi red ostaje
    for (const edge of ["\n", "\t", "\u00a0", "\r\n", "\u200b", "\u3000"]) {
      const note = edge + "a".repeat(200) + edge;
      const r = validateSubmitInput({ ...base, note, items: [{ productId: U, quantity: 1, note }] });
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.data.note).toHaveLength(200);
        expect(r.data.items[0].note).toHaveLength(200);
      }
    }
  });

  it("test_AS_174_item_note_sent_to_the_action_is_already_trimmed_and_whitespace_only_becomes_empty", () => {
    const r = validateSubmitInput({ ...base, items: [{ productId: U, quantity: 1, note: "\n" + "a".repeat(200) }, { productId: "22222222-2222-4222-8222-222222222222", quantity: 1, note: " \n\t " }] });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.items[0].note).toBe("a".repeat(200));
      expect(r.data.items[1].note).toBe(""); // akcija ga izostavlja (prazno)
    }
    expect(validateSubmitInput({ ...base, items: [{ productId: U, quantity: 1, note: "\n" + "a".repeat(201) }] })).toEqual({ ok: false, error: "note_too_long" });
  });
});
