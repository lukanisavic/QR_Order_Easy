// F065: klijentski tok otpremanja logoa — smanji, upload u folder lokala, potvrda; čišćenje kod greške.
import { describe, expect, it, vi } from "vitest";
import { uploadLogoDirect, type LogoUploadDeps } from "@/lib/venue/logo-client";

const V = "11111111-1111-4111-8111-111111111111";
const file = new Blob(["x"], { type: "image/png" });
type Mocks = { storageUpload: ReturnType<typeof vi.fn>; storageRemove: ReturnType<typeof vi.fn>; confirm: ReturnType<typeof vi.fn> };
function deps(over: Partial<LogoUploadDeps> = {}) {
  return {
    compress: vi.fn(async () => ({ ok: true as const, blob: new Blob(["y"], { type: "image/webp" }) })),
    storageUpload: vi.fn(async () => ({ error: null })),
    storageRemove: vi.fn(async () => undefined),
    confirm: vi.fn(async () => ({ ok: true as const, url: "u" })),
    newId: () => "id1",
    ...over,
  } as unknown as LogoUploadDeps & Mocks;
}

describe("AS-156 logo upload klijent", () => {
  it("test_AS_156_uploads_into_own_logo_folder_then_confirms_path_only", async () => {
    const d = deps();
    expect(await uploadLogoDirect(d, V, file)).toEqual({ ok: true, url: "u" });
    expect(d.storageUpload.mock.calls[0][0]).toBe(`${V}/logo/id1.webp`);
    expect(d.confirm).toHaveBeenCalledWith({ path: `${V}/logo/id1.webp` });
  });
  it("test_AS_156_no_file_or_bad_compress_stops_before_upload", async () => {
    const d = deps({ compress: vi.fn(async () => ({ ok: false as const, error: "imageBadType" as const })) as never });
    expect(await uploadLogoDirect(d, V, null)).toEqual({ ok: false, error: "imageRequired" });
    expect(await uploadLogoDirect(d, V, new Blob([]))).toEqual({ ok: false, error: "imageRequired" });
    expect(await uploadLogoDirect(d, V, file)).toEqual({ ok: false, error: "imageBadType" });
    const g = deps({ compress: vi.fn(async () => ({ ok: false as const, error: "forbidden" as never })) as never });
    expect(await uploadLogoDirect(g, V, file)).toEqual({ ok: false, error: "generic" });
    const t = deps({ compress: vi.fn(async () => ({ ok: true as const, blob: new Blob(["z"], { type: "image/gif" }) })) as never });
    expect(await uploadLogoDirect(t, V, file)).toEqual({ ok: false, error: "imageBadType" });
    expect(d.storageUpload).not.toHaveBeenCalled();
  });
  it("test_AS_156_storage_denied_is_forbidden_other_errors_generic", async () => {
    expect(await uploadLogoDirect(deps({ storageUpload: vi.fn(async () => ({ error: { statusCode: "403" } })) as never }), V, file)).toEqual({ ok: false, error: "forbidden" });
    expect(await uploadLogoDirect(deps({ storageUpload: vi.fn(async () => ({ error: { message: "new row violates row-level security" } })) as never }), V, file)).toEqual({ ok: false, error: "forbidden" });
    expect(await uploadLogoDirect(deps({ storageUpload: vi.fn(async () => ({ error: { message: "boom" } })) as never }), V, file)).toEqual({ ok: false, error: "generic" });
  });
  it("test_AS_156_failed_confirm_removes_uploaded_object", async () => {
    const a = deps({ confirm: vi.fn(async () => ({ ok: false as const, error: "imageBadType" as const })) as never });
    expect(await uploadLogoDirect(a, V, file)).toEqual({ ok: false, error: "imageBadType" });
    expect(a.storageRemove).toHaveBeenCalledWith(`${V}/logo/id1.webp`);
  });
  it("test_AS_156_throwing_confirm_never_removes_the_object_even_when_reread_shows_old_value", async () => {
    // Trka: poziv je pukao, a upis na serveru može još biti u toku; brisanje bi ostavilo bazu sa putanjom bez objekta.
    for (const stored of [null, `${V}/logo/stari.webp`]) {
      const b = deps({ confirm: vi.fn(async () => { throw new Error("net"); }) as never, readStoredLogo: vi.fn(async () => stored) as never });
      expect(await uploadLogoDirect(b, V, file)).toEqual({ ok: false, error: "generic" });
      expect(b.storageRemove).not.toHaveBeenCalled();
    }
  });
  it("test_AS_156_confirm_throws_after_server_saved_keeps_file_and_succeeds", async () => {
    const d = deps({ confirm: vi.fn(async () => { throw new Error("timeout"); }) as never, readStoredLogo: vi.fn(async () => `${V}/logo/id1.webp`) as never });
    expect(await uploadLogoDirect(d, V, file)).toEqual({ ok: true, url: null });
    expect(d.storageRemove).not.toHaveBeenCalled();
  });
  it("test_AS_156_confirm_throws_and_state_unknown_keeps_file", async () => {
    const noRead = deps({ confirm: vi.fn(async () => { throw new Error("net"); }) as never });
    expect(await uploadLogoDirect(noRead, V, file)).toEqual({ ok: false, error: "generic" });
    expect(noRead.storageRemove).not.toHaveBeenCalled();
    const failRead = deps({ confirm: vi.fn(async () => { throw new Error("net"); }) as never, readStoredLogo: vi.fn(async () => { throw new Error("db"); }) as never });
    expect(await uploadLogoDirect(failRead, V, file)).toEqual({ ok: false, error: "generic" });
    expect(failRead.storageRemove).not.toHaveBeenCalled();
  });
});
