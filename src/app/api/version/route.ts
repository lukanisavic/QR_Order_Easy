/** Vraća SHA commita iz kojeg je napravljena ova objava (za provjeru automatskog redeploya). */
export function GET() {
  return Response.json(
    { sha: process.env.VERCEL_GIT_COMMIT_SHA ?? null },
    { headers: { "cache-control": "no-store" } },
  );
}
