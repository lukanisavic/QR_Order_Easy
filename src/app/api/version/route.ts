import { connection } from "next/server";

/** Vraća SHA commita iz kojeg je napravljena ova objava (za provjeru automatskog redeploya). */
export async function GET() {
  // Cache Components bi inače unaprijed izrenderisao rutu; connection() je čini dinamičnom (ƒ).
  await connection();
  return Response.json(
    { sha: process.env.VERCEL_GIT_COMMIT_SHA ?? null },
    { headers: { "cache-control": "no-store", "cdn-cache-control": "no-store" } },
  );
}
