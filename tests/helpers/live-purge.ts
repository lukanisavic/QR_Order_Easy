// F195 (M9 FU-2): auth_throttle_purge_test() briše redove u cijeloj bazi, pa se na projektu koji nije lokalni
// (.env = produkcija) poziva samo uz izričit pristanak E2E_ALLOW_LIVE_PURGE=1.
export function purgeAllowed(url: string | undefined, env: Record<string, string | undefined>): boolean {
  if (!url) return false;
  if (env.E2E_ALLOW_LIVE_PURGE === "1") return true;
  try {
    return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname);
  } catch {
    return false;
  }
}
