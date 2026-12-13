// @vitest-environment node
import { describe, expect, it } from "vitest";

const site = process.env.NEXT_PUBLIC_SITE_URL;

describe.skipIf(!site)("AS-168 objava na Vercelu", () => {
  it("test_AS_168_production_url_responds_200_with_home_page", async () => {
    const res = await fetch(site as string, { redirect: "follow" });
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html.toLowerCase()).toContain("<html");
  });

  it("test_AS_168_unknown_path_is_not_a_server_error", async () => {
    const res = await fetch(`${site}/ova-stranica-ne-postoji-xyz`);
    expect(res.status).toBeLessThan(500);
  });
});
