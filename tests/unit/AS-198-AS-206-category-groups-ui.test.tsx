// F214: grupa Piće/Hrana u formama, prijedlozi kategorija, grupisan spisak i prva grupa u podešavanjima.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const m = vi.hoisted(() => ({ toast: { success: vi.fn(), error: vi.fn() }, refresh: vi.fn(), update: vi.fn() }));
vi.mock("sonner", () => ({ toast: m.toast }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: m.refresh }) }));
vi.mock("@/app/panel/podesavanja/actions", () => ({ updateVenueSettingsAction: m.update, confirmVenueLogoAction: vi.fn(), removeVenueLogoAction: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));

import { CategoriesManager, type CategoryActions, type CategoryRow } from "@/components/panel/categories-manager";
import { VenueSettingsForm } from "@/components/panel/venue-settings-form";
import { GALLERY, findGalleryImage } from "@/lib/menu/gallery";
import { CATEGORY_SUGGESTIONS, availableSuggestions } from "@/lib/menu/suggestions";

const wrap = (ui: React.ReactNode) => (
  <NextIntlClientProvider locale="sr" messages={sr}>
    {ui}
  </NextIntlClientProvider>
);
const acts = (): CategoryActions => ({
  create: vi.fn().mockResolvedValue({ ok: true }),
  rename: vi.fn().mockResolvedValue({ ok: true }),
  remove: vi.fn().mockResolvedValue({ ok: true }),
  reorder: vi.fn().mockResolvedValue({ ok: true }),
});
const setup = (categories: CategoryRow[], actions = acts(), firstGroup?: "pice" | "hrana") => {
  render(wrap(<CategoriesManager categories={categories} actions={actions} firstGroup={firstGroup} />));
  return actions;
};
const openAdd = () => fireEvent.click(screen.getByRole("button", { name: /^Dodaj (prvu )?kategoriju$/ }));
const suggestionNames = () => within(screen.getByTestId("category-suggestions")).queryAllByRole("button").map((b) => b.textContent);
const rows: CategoryRow[] = [
  { id: "a", name: "Kafa", productCount: 1, menuGroup: "pice" },
  { id: "b", name: "Burgeri", productCount: 1, menuGroup: "hrana" },
  { id: "c", name: "Sokovi", productCount: 1, menuGroup: "pice" },
  { id: "d", name: "Supe", productCount: 1, menuGroup: "hrana" },
];

beforeEach(() => m.update.mockResolvedValue({ ok: true }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AS-198 grupa kategorije", () => {
  it("test_AS_198_new_category_offers_two_group_choices_and_sends_chosen_one", async () => {
    const a = setup([]);
    openAdd();
    const group = await screen.findByTestId("category-group");
    expect((within(group).getByRole("radio", { name: "Piće" }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(within(group).getByRole("radio", { name: "Hrana" }));
    fireEvent.change(screen.getByLabelText("Naziv kategorije"), { target: { value: "Palačinke" } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(a.create).toHaveBeenCalledWith({ name: "Palačinke", menuGroup: "hrana" }));
  });
  it("test_AS_198_edit_shows_current_group_and_sends_the_change", async () => {
    const a = setup(rows);
    fireEvent.click(screen.getByRole("button", { name: "Izmijeni kategoriju Burgeri" }));
    const group = await screen.findByTestId("category-group");
    expect((within(group).getByRole("radio", { name: "Hrana" }) as HTMLInputElement).checked).toBe(true);
    expect(screen.queryByTestId("category-suggestions")).toBeNull();
    fireEvent.click(within(group).getByRole("radio", { name: "Piće" }));
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(a.rename).toHaveBeenCalledWith({ id: "b", name: "Burgeri", menuGroup: "pice" }));
  });
});

describe("AS-206 prijedlozi", () => {
  it("test_AS_206_list_matches_the_agreed_names_per_group", () => {
    expect(availableSuggestions("pice", []).map((s) => s.name)).toEqual(["Kafa", "Čaj", "Sokovi", "Pivo", "Vino", "Kokteli", "Žestoka pića"]);
    expect(availableSuggestions("hrana", []).map((s) => s.name)).toEqual(["Doručak", "Predjela", "Supe", "Salate", "Sendviči", "Burgeri", "Pizze", "Tjestenina", "Roštilj", "Glavna jela", "Dezerti"]);
  });
  it("test_AS_206_every_suggestion_image_exists_and_only_predjela_and_zestoka_pica_have_none", () => {
    for (const s of CATEGORY_SUGGESTIONS) if (s.galleryKey) expect(findGalleryImage(s.galleryKey), s.name).not.toBeNull();
    expect(CATEGORY_SUGGESTIONS.filter((s) => !s.galleryKey).map((s) => s.name)).toEqual(["Žestoka pića", "Predjela"]);
  });
  it("test_AS_206_pizza_photo_is_labelled_Pizze_with_unchanged_file", () => {
    expect(GALLERY.find((g) => g.file === "pice.webp")).toMatchObject({ key: "pice", label: "Pizze" });
  });
  it("test_AS_206_existing_names_are_not_offered_again_ignoring_case_and_accents", async () => {
    setup([...rows, { id: "e", name: " sendvici ", productCount: 0 }, { id: "f", name: "Deserti", productCount: 0 }]);
    openAdd();
    await screen.findByTestId("category-suggestions");
    expect(suggestionNames()).toEqual(["Čaj", "Pivo", "Vino", "Kokteli", "Žestoka pića"]);
    fireEvent.click(screen.getByRole("radio", { name: "Hrana" }));
    expect(suggestionNames()).toEqual(["Doručak", "Predjela", "Salate", "Pizze", "Tjestenina", "Roštilj", "Glavna jela"]);
  });
  it("test_AS_206_one_tap_fills_name_group_and_image_and_saves_them", async () => {
    const a = setup([]);
    openAdd();
    fireEvent.click(await screen.findByRole("radio", { name: "Hrana" }));
    fireEvent.click(screen.getByRole("button", { name: "Pizze" }));
    expect((screen.getByLabelText("Naziv kategorije") as HTMLInputElement).value).toBe("Pizze");
    expect(screen.getByTestId("new-category-preview").getAttribute("src")).toBe("/galerija/pice.webp");
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(a.create).toHaveBeenCalledWith({ name: "Pizze", menuGroup: "hrana", galleryKey: "pice" }));
  });
  it("test_AS_206_filled_values_stay_editable_before_saving", async () => {
    const a = setup([]);
    openAdd();
    fireEvent.click(await screen.findByRole("button", { name: "Kafa" }));
    fireEvent.change(screen.getByLabelText("Naziv kategorije"), { target: { value: "Topli napici" } });
    fireEvent.click(screen.getByRole("button", { name: "Promijeni sliku" }));
    fireEvent.click(screen.getByRole("button", { name: "Izaberi sliku: Čaj" }));
    expect(screen.getByTestId("new-category-preview").getAttribute("src")).toBe("/galerija/caj.webp");
    fireEvent.click(screen.getByRole("button", { name: "Ukloni sliku" }));
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(a.create).toHaveBeenCalledWith({ name: "Topli napici" }));
  });
  it("test_AS_206_suggestion_without_photo_shows_icon_and_sends_no_image", async () => {
    const a = setup([]);
    openAdd();
    fireEvent.click(await screen.findByRole("button", { name: "Žestoka pića" }));
    expect(screen.getByTestId("new-category-icon")).toBeTruthy();
    expect(screen.queryByTestId("new-category-preview")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(a.create).toHaveBeenCalledWith({ name: "Žestoka pića" }));
  });
});

describe("AS-066 grupisan spisak i redosljed", () => {
  const names = () => screen.getAllByTestId("category-name").map((e) => e.textContent);
  it("test_AS_066_list_is_grouped_with_the_first_group_on_top", () => {
    setup(rows, acts(), "hrana");
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Hrana", "Piće"]);
    expect(names()).toEqual(["Burgeri", "Supe", "Kafa", "Sokovi"]);
  });
  it("test_AS_066_arrows_move_within_group_and_save_the_order_as_shown", async () => {
    const a = setup(rows);
    expect(screen.getByRole("button", { name: "Pomjeri kategoriju Sokovi dolje" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Pomjeri kategoriju Burgeri gore" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Pomjeri kategoriju Sokovi gore" }));
    await waitFor(() => expect(a.reorder).toHaveBeenCalledWith({ ids: ["c", "a", "b", "d"] }));
  });
});

describe("AS-200 prva grupa u podešavanjima", () => {
  const form = (firstGroup?: "pice" | "hrana") => render(wrap(<VenueSettingsForm venueId="v1" name="Kafić" logoUrl={null} brandColor={null} firstGroup={firstGroup} />));
  it("test_AS_200_default_is_Pice_and_choosing_Hrana_is_saved", async () => {
    form();
    expect((screen.getByRole("radio", { name: "Piće" }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: "Hrana" }));
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(m.update).toHaveBeenCalledWith({ name: "Kafić", brandColor: "", firstMenuGroup: "hrana" }));
  });
  it("test_AS_200_saved_choice_is_shown_and_can_be_returned_to_Pice", async () => {
    form("hrana");
    expect((screen.getByRole("radio", { name: "Hrana" }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: "Piće" }));
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(m.update).toHaveBeenCalledWith({ name: "Kafić", brandColor: "", firstMenuGroup: "pice" }));
  });
});
