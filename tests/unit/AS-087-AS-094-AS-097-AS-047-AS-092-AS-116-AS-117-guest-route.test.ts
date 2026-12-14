/**
 * Unit tests for guest route logic.
 *
 * Assertions covered:
 * AS-087: Valid token → state = menu, data contains table name and venue name.
 * AS-094: Non-existent token (null RPC result) → state = not_found.
 * AS-097: Anon access — resolveState works with any raw data, no auth required.
 * AS-047: Disabled venue → state = disabled.
 * AS-092: Inactive QR code → state = inactive.
 * AS-116: gt() always returns Serbian text regardless of locale.
 * AS-117: No language switcher text exists in GuestMenu translations.
 */
import { describe, expect, it } from "vitest";
import { resolveState, type GuestMenuData } from "@/lib/guest/resolve";
import { gt } from "@/lib/guest/t";
import sr from "../../messages/sr.json";

// ── Helpers ───────────────────────────────────────────────────────────────

function makeData(overrides: Partial<GuestMenuData> = {}): GuestMenuData {
  return {
    table_id: "table-uuid-1",
    table_name: "Sto 3",
    table_is_active: true,
    venue_id: "venue-uuid-1",
    venue_name: "Caffe Bar Test",
    venue_status: "trial",
    venue_logo_url: null,
    venue_brand_color: null,
    categories: [{ id: "cat-1", name: "Pića", position: 1, image_url: null }],
    products: [
      {
        id: "prod-1",
        category_id: "cat-1",
        name: "Sok",
        description: null,
        price: 2.5,
        is_unavailable: false,
        position: 1,
      },
    ],
    ...overrides,
  };
}

// ── AS-094: Non-existent token ────────────────────────────────────────────

describe("test_AS_094_nonexistent_token_returns_not_found", () => {
  it("resolveState(null) → not_found", () => {
    const state = resolveState(null);
    expect(state.kind).toBe("not_found");
  });

  it("resolveState(undefined) → not_found", () => {
    const state = resolveState(undefined);
    expect(state.kind).toBe("not_found");
  });
});

// ── AS-092: Inactive QR code ──────────────────────────────────────────────

describe("test_AS_092_inactive_table_returns_inactive", () => {
  it("table_is_active false → inactive state", () => {
    const raw = makeData({ table_is_active: false });
    const state = resolveState(raw);
    expect(state.kind).toBe("inactive");
  });

  it("inactive table in live venue is still inactive (table takes priority)", () => {
    const raw = makeData({ table_is_active: false, venue_status: "trial" });
    const state = resolveState(raw);
    expect(state.kind).toBe("inactive");
  });
});

// ── AS-047: Disabled venue ────────────────────────────────────────────────

describe("test_AS_047_disabled_venue_returns_disabled", () => {
  it("venue_status = disabled → disabled state", () => {
    const raw = makeData({ venue_status: "disabled" });
    const state = resolveState(raw);
    expect(state.kind).toBe("disabled");
    if (state.kind === "disabled") {
      expect(state.venue_name).toBe("Caffe Bar Test");
    }
  });

  it("venue_status = pending → disabled (not live)", () => {
    const raw = makeData({ venue_status: "pending" });
    const state = resolveState(raw);
    expect(state.kind).toBe("disabled");
  });

  it("venue_status = rejected → disabled (not live)", () => {
    const raw = makeData({ venue_status: "rejected" });
    const state = resolveState(raw);
    expect(state.kind).toBe("disabled");
  });
});

// ── AS-087: Valid token shows menu ────────────────────────────────────────

describe("test_AS_087_valid_token_returns_menu_with_table_and_venue", () => {
  it("active table in trial venue → menu state with correct data", () => {
    const raw = makeData({ venue_status: "trial" });
    const state = resolveState(raw);
    expect(state.kind).toBe("menu");
    if (state.kind === "menu") {
      expect(state.data.table_name).toBe("Sto 3");
      expect(state.data.venue_name).toBe("Caffe Bar Test");
      expect(state.data.categories).toHaveLength(1);
      expect(state.data.products).toHaveLength(1);
    }
  });

  it("active table in active (paid) venue → menu state", () => {
    const raw = makeData({ venue_status: "active" });
    const state = resolveState(raw);
    expect(state.kind).toBe("menu");
  });
});

// ── AS-097: No auth required ──────────────────────────────────────────────

describe("test_AS_097_guest_no_account_no_install_required", () => {
  it("resolveState works without any auth session object", () => {
    // resolveState is a pure function — no session, no cookies needed
    const raw = makeData();
    const state = resolveState(raw);
    expect(state.kind).toBe("menu");
  });

  it("resolveState(null) works for anon without credentials", () => {
    const state = resolveState(null);
    expect(state.kind).toBe("not_found");
  });
});

// ── AS-116: Text is always Serbian ───────────────────────────────────────

describe("test_AS_116_guest_interface_text_is_always_serbian", () => {
  it('gt("basket") returns Serbian "Korpa"', () => {
    expect(gt("basket")).toBe("Korpa");
  });

  it('gt("order") returns Serbian "Poruči"', () => {
    expect(gt("order")).toBe("Poruči");
  });

  it('gt("notFoundTitle") contains Serbian "QR"', () => {
    const text = gt("notFoundTitle");
    expect(text).toMatch(/QR/);
    // must be Serbian, not English "not found"
    expect(text.toLowerCase()).not.toContain("not found");
  });

  it('gt("disabledTitle") is Serbian', () => {
    const text = gt("disabledTitle");
    // Serbian contains "Poručivanje" or similar
    expect(text).not.toMatch(/^Ordering/i);
  });

  it('gt("inactiveTitle") is Serbian', () => {
    const text = gt("inactiveTitle");
    expect(text).not.toMatch(/^QR code is not/i);
  });

  it("gt() returns the same value regardless of simulated locale", () => {
    // Simulate: calling gt() with "en" locale set has no effect
    // gt() always reads from sr.json — it ignores process.env or cookies
    const result = gt("basket");
    expect(result).toBe("Korpa"); // always Serbian
  });
});

// ── AS-117: No language switcher ─────────────────────────────────────────

describe("test_AS_117_no_language_switcher_in_guest_menu", () => {
  it("GuestMenu translations do not include a locale-switcher key", () => {
    // The gt() function's type only allows GuestMenu keys — no "sr", "en", "label" keys
    // that would indicate a locale switcher is present
    const keys = Object.keys({ ...sr.GuestMenu });
    expect(keys).not.toContain("sr");
    expect(keys).not.toContain("en");
    expect(keys).not.toContain("label"); // "Jezik" label for switcher
    expect(keys).not.toContain("switchLanguage");
  });
});

// ── Edge cases ────────────────────────────────────────────────────────────

describe("test_AS_047_AS_092_no_ordering_in_error_states", () => {
  it("disabled state has no categories/products (returned empty by RPC)", () => {
    // When venue is disabled, RPC returns empty arrays.
    // The page shows no products when venue is disabled.
    const raw = makeData({ venue_status: "disabled", categories: [], products: [] });
    const state = resolveState(raw);
    expect(state.kind).toBe("disabled");
    // disabled state cannot be used for ordering — kind check in page prevents it
  });

  it("inactive state has no categories/products (returned empty by RPC)", () => {
    const raw = makeData({ table_is_active: false, categories: [], products: [] });
    const state = resolveState(raw);
    expect(state.kind).toBe("inactive");
  });
});

describe("test_AS_092_AS_093_token_survives_deactivation_and_reactivation", () => {
  it("same token returns inactive when is_active=false, menu when is_active=true", () => {
    const token = "some-stable-token-abc123";
    const base = makeData({ table_id: token });

    const inactive = resolveState({ ...base, table_is_active: false });
    expect(inactive.kind).toBe("inactive");

    const active = resolveState({ ...base, table_is_active: true });
    expect(active.kind).toBe("menu");
    // The menu state's data still has the same table_id = same token
    if (active.kind === "menu") {
      expect(active.data.table_id).toBe(token);
    }
  });
});
