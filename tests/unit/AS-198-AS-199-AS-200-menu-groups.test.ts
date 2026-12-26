// F213: sloj podataka za grupe Piće/Hrana (bez baze).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { resolveState, type GuestMenuData } from "@/lib/guest/resolve";
import { DEMO_CATEGORIES, demoContentSchema } from "@/lib/demo/demo-venue";
import { MENU_GROUPS, toMenuGroup } from "@/lib/menu/groups";

const raw = (over: object = {}) => ({
  table_id: "t1", table_name: "Sto 1", table_is_active: true, venue_id: "v1", venue_name: "Lokal",
  venue_status: "active", venue_logo_url: null, venue_brand_color: null,
  categories: [{ id: "c1", name: "Kafa", position: 1, image_url: null }],
  products: [],
  ...over,
});
const data = (r: unknown): GuestMenuData => {
  const s = resolveState(r);
  if (s.kind !== "menu") throw new Error(s.kind);
  return s.data;
};

describe("F213 grupe menija: čitanje za gosta", () => {
  it("test_AS_199_guest_data_keeps_the_group_of_every_category", () => {
    const d = data(raw({
      categories: [
        { id: "c1", name: "Kafa", position: 1, image_url: null, menu_group: "pice" },
        { id: "c2", name: "Supe", position: 2, image_url: null, menu_group: "hrana" },
      ],
    }));
    expect(d.categories.map((c) => c.menu_group)).toEqual(["pice", "hrana"]);
  });

  it("test_AS_200_guest_data_carries_the_owner_choice_of_first_group", () => {
    expect(data(raw({ venue_first_menu_group: "hrana" })).venue_first_menu_group).toBe("hrana");
    expect(data(raw({ venue_first_menu_group: "pice" })).venue_first_menu_group).toBe("pice");
  });

  it("test_AS_200_menu_opens_on_drinks_when_nothing_is_chosen_or_the_database_is_older", () => {
    const d = data(raw());
    expect(d.venue_first_menu_group).toBe("pice");
    expect(d.categories[0]?.menu_group).toBe("pice");
  });

  it("test_AS_198_only_the_two_groups_exist_and_anything_else_reads_as_drinks", () => {
    expect([...MENU_GROUPS]).toEqual(["pice", "hrana"]);
    expect(["hrana", "pice", null, "desert", 1].map(toMenuGroup)).toEqual(["hrana", "pice", "pice", "pice", "pice"]);
  });

  it("test_AS_198_demo_seed_gives_every_category_its_group", () => {
    expect(Object.fromEntries(DEMO_CATEGORIES.map((c) => [c.name, c.group]))).toEqual({
      Kafa: "pice", Sokovi: "pice", Pivo: "pice", Kokteli: "pice", Sendviči: "hrana", Deserti: "hrana", Čaj: "pice",
      Predjela: "hrana", Salate: "hrana", Pizze: "hrana", Tjestenina: "hrana", Roštilj: "hrana", "Glavna jela": "hrana",
    });
    expect(demoContentSchema.safeParse(DEMO_CATEGORIES).success).toBe(true);
    expect(demoContentSchema.safeParse([{ ...DEMO_CATEGORIES[0], group: "ostalo" }]).success).toBe(false);
  });

  // Jednokratno razvrstavanje postojećih kategorija: izrazi se čitaju iz same migracije.
  it("test_AS_198_migration_classifies_existing_categories_by_name_and_unclear_ones_as_drinks", () => {
    const sql = readFileSync("supabase/migrations/20261231320000_category_menu_groups.sql", "utf8");
    const food = new RegExp(/lower\(name\) ~ '([^']+)'/.exec(sql)![1]!, "u");
    const drink = new RegExp(/lower\(name\) !~ '([^']+)'/.exec(sql)![1]!, "u");
    const group = (n: string) => (food.test(n.toLowerCase()) && !drink.test(n.toLowerCase()) ? "hrana" : "pice");
    const drinks = ["Kafa", "Čaj", "Sokovi", "Pivo", "Vino", "Kokteli", "Žestoka pića", "Pića", "Hrana i piće", "Ostalo"];
    const foods = ["Doručak", "Predjela", "Supe", "Salate", "Sendviči", "SENDVIČI", "Burgeri", "Pizze", "Tjestenina", "Roštilj", "Glavna jela", "Dezerti", "Deserti"];
    expect(drinks.filter((n) => group(n) !== "pice")).toEqual([]);
    expect(foods.filter((n) => group(n) !== "hrana")).toEqual([]);
  });
});
