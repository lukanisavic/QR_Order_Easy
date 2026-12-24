// @vitest-environment node
// F164 (dopuna F163) / AS-165: teardown briše samo test podatke ovog pokretanja; pravi korisnici i lokali se ne biraju.
import { describe, expect, it } from "vitest";
import { isTestContactMessage, isTestUserEmail, selectUsers, selectVenues } from "../../scripts/test-data-rules.mjs";

const TAG = "k7q";
const SFX = `m1abc2d${TAG}z9`; // vrijeme (7 znakova) + tag + 2 znaka

describe("AS-165 test-data-rules", () => {
  it("test_AS_165_real_email_containing_matching_string_is_not_selected", () => {
    const users = [
      { id: "1", email: `imeprezime${SFX}@gmail.com` },
      { id: "2", email: `${SFX}@example.invalid` }, // bez test- prefiksa
      { id: "3", email: `test-a-${SFX}@gmail.com` }, // pogrešna domena
      { id: "4", email: `marko${SFX}@x.test` }, // bez test- prefiksa
    ];
    expect(selectUsers(users, TAG)).toEqual([]);
  });
  it("test_AS_165_test_users_of_this_run_are_selected", () => {
    const users = [
      { id: "1", email: `test-e2e-f154-st-${SFX}@example.invalid` },
      { id: "2", email: `TEST-x-${SFX}@X.TEST` },
      { id: "3", email: "test-e2e-short@example.invalid" }, // bez sufiksa ovog pokretanja
      { id: "4", email: `test-x-m1abc2dzzz${"ab"}@example.invalid` }, // tag nekog drugog pokretanja
    ];
    expect(selectUsers(users, TAG).map((u: { id: string }) => u.id)).toEqual(["1", "2"]);
  });
  it("test_AS_165_real_venue_name_containing_matching_string_is_not_selected", () => {
    const venues = [
      { id: "v1", name: `Kafana ${SFX}` },
      { id: "v2", name: `Restoran Test ${SFX}` }, // ne počinje sa test
      { id: "v3", name: `F143 ${SFX}` },
    ];
    const owners = new Map([["v1", ["vlasnik@gmail.com"]], ["v2", [`pravi${SFX}@gmail.com`]]]);
    expect(selectVenues(venues, owners, TAG)).toEqual([]);
  });
  it("test_AS_165_test_venues_of_this_run_are_selected_by_owner_or_by_name", () => {
    const venues = [
      { id: "v1", name: "Bilo kakav naziv" }, // vlasnik je test korisnik ovog pokretanja
      { id: "v2", name: `Test-f151 ${SFX}` },
      { id: "v3", name: `test-f151 other` }, // nema sufiksa
      { id: "v4", name: `F143 ${SFX}` }, // vlasnik test korisnik drugog pokretanja
    ];
    const owners = new Map([["v1", [`test-f143-${SFX}@example.invalid`]], ["v4", ["test-f143-m1abc2dzzzab@example.invalid"]]]);
    expect(selectVenues(venues, owners, TAG).map((v: { id: string }) => v.id)).toEqual(["v1", "v2"]);
  });
  it("test_AS_165_without_tag_only_prefix_and_domain_rules_apply", () => {
    expect(isTestUserEmail("test-a@example.invalid", null)).toBe(true);
    expect(isTestUserEmail("imeprezime5@example.invalid", null)).toBe(false);
    expect(isTestUserEmail(undefined as unknown as string, null)).toBe(false);
  });
  it("test_AS_145_staff_internal_domain_only_test_prefixed_addresses_with_run_suffix_are_selected", () => {
    const users = [
      { id: "1", email: `test.f64s.${SFX}@staff.qr-order-easy.invalid` },
      { id: "2", email: `test-f64s-${SFX}@staff.qr-order-easy.invalid` },
      { id: "3", email: `marko${SFX}@staff.qr-order-easy.invalid` }, // pravi zaposleni, bez test prefiksa
      { id: "4", email: `testera.${SFX}@staff.qr-order-easy.invalid` }, // "test" bez - ili .
      { id: "5", email: "test.f64s.nosuffix@staff.qr-order-easy.invalid" }, // bez sufiksa pokretanja
    ];
    expect(selectUsers(users, TAG).map((u: { id: string }) => u.id)).toEqual(["1", "2"]);
    expect(isTestUserEmail("test.x@staff.qr-order-easy.invalid", null)).toBe(true);
    expect(isTestUserEmail("ana@staff.qr-order-easy.invalid", null)).toBe(false);
  });
  it("test_AS_016_contact_message_rule_selects_only_test_rows", () => {
    expect(isTestContactMessage({ email: `test-f081-a-${SFX}@example.invalid`, name: "x" }, TAG)).toBe(true);
    expect(isTestContactMessage({ email: null, name: `test-f081 phone ${SFX}` }, TAG)).toBe(true);
    expect(isTestContactMessage({ email: null, name: "test-f081 phone" }, null)).toBe(true);
    expect(isTestContactMessage({ email: null, name: "Marko Markovic" }, null)).toBe(false);
    expect(isTestContactMessage({ email: "marko@gmail.com", name: `test-f081 ${SFX}` }, TAG)).toBe(false);
    expect(isTestContactMessage({ email: null, name: `test-f081 phone ${SFX}` }, "zzz")).toBe(false);
  });

  it("test_AS_165_legacy_F0NN_test_venue_names_are_selected_without_tag_but_real_names_are_not", () => {
    const venues = [
      { id: "a", name: "F008 test mxabc123" },
      { id: "b", name: "F010 test mxabc123" },
      { id: "c", name: "F0123 test x" }, // pogrešan obrazac
      { id: "d", name: "F008 test mxabc123 Kafana" }, // dodatak
      { id: "e", name: "Caffe Bar Demo" },
      { id: "f", name: "F008 testovi abc" },
    ];
    expect(selectVenues(venues, new Map(), null).map((v: { id: string }) => v.id)).toEqual(["a", "b"]);
  });

  it("test_AS_161_F187_legacy_f0NN_example_invalid_users_and_F0NN_A_B_venues_are_selected_but_demo_and_real_are_not", () => {
    const users = [
      { id: "1", email: "f011-owner-abc123@example.invalid" },
      { id: "2", email: "f154-x.y@example.invalid" },
      { id: "3", email: "demo.vlasnik@example.invalid" },
      { id: "4", email: "demo.konobar@example.invalid" },
      { id: "5", email: "f011-owner@gmail.com" },
      { id: "6", email: "f01-owner@example.invalid" },
      { id: "7", email: "real.person@example.com" },
    ];
    expect(selectUsers(users, null).map((u: { id: string }) => u.id)).toEqual(["1", "2"]);
    const venues = [
      { id: "a", name: "F011 A mxabc123" },
      { id: "b", name: "F011 B mxabc123" },
      { id: "c", name: "Caffe Bar Demo" },
      { id: "d", name: "F011 AB mxabc123" },
      { id: "e", name: "Kafana Mala" },
    ];
    const owners = new Map([["c", ["demo.vlasnik@example.invalid"]], ["e", ["pravi@gmail.com"]]]);
    expect(selectVenues(venues, owners, null).map((v: { id: string }) => v.id)).toEqual(["a", "b"]);
    const withOwner = [{ id: "z", name: "Bilo sta" }];
    expect(selectVenues(withOwner, new Map([["z", ["f020-abc@example.invalid"]]]), null)).toHaveLength(1);
  });
});
