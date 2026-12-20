/** F053: čista logika „prije X minuta“ (AS-124). Nikad negativno (sat uređaja može žuriti). */
export type TimeAgo =
  | { unit: "now" }
  | { unit: "minutes"; count: number }
  | { unit: "hours"; count: number };

export function timeAgo(createdAt: string, nowMs: number): TimeAgo {
  const created = Date.parse(createdAt);
  const diff = Number.isFinite(created) ? Math.max(0, nowMs - created) : 0;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return { unit: "now" };
  if (minutes < 60) return { unit: "minutes", count: minutes };
  return { unit: "hours", count: Math.floor(minutes / 60) };
}
