import { z } from "zod";
import type { Database } from "@/lib/supabase/database.types";

export const CONTACT_PAGE_SIZE = 20;

export type ContactMessageRow = Pick<
  Database["public"]["Tables"]["contact_messages"]["Row"],
  "id" | "name" | "venue_name" | "email" | "phone" | "message" | "created_at" | "read_at"
>;

export const CONTACT_COLUMNS = "id, name, venue_name, email, phone, message, created_at, read_at";

/** Broj stranice iz URL-a: samo cio broj >= 1, sve ostalo je stranica 1. */
export function parsePage(value: string | string[] | undefined): number {
  const v = Array.isArray(value) ? value[0] : value;
  if (!v || !/^\d{1,6}$/.test(v)) return 1;
  return Math.max(1, Number(v));
}

/** Opseg redova (uključivo) za Supabase range(); stranica po CONTACT_PAGE_SIZE redova. */
export function pageRange(page: number): { from: number; to: number } {
  const from = (page - 1) * CONTACT_PAGE_SIZE;
  return { from, to: from + CONTACT_PAGE_SIZE - 1 };
}

export function totalPages(total: number): number {
  return Math.max(1, Math.ceil(total / CONTACT_PAGE_SIZE));
}

export const contactMessageActionSchema = z.object({
  id: z.string().uuid("invalidInput"),
  action: z.enum(["markRead", "markUnread", "delete"], { message: "invalidInput" }),
});

export type ContactMessageErrorKey = "invalidInput" | "forbidden" | "notFound" | "generic";
export type ContactMessageResult = { ok: true } | { ok: false; error: ContactMessageErrorKey };

type Changed = { data: { id: string }[] | null; error: unknown };
export type ContactMessageDeps = {
  isSuperadmin: () => Promise<boolean>;
  setRead: (id: string, readAt: string | null) => Promise<Changed>;
  remove: (id: string) => Promise<Changed>;
  now: () => Date;
};

/** Mijenja samo jednu poruku: oznaka pročitano (read_at) ili brisanje. Ništa drugo se ne dira. */
export async function changeContactMessage(deps: ContactMessageDeps, raw: unknown): Promise<ContactMessageResult> {
  const p = contactMessageActionSchema.safeParse(raw);
  if (!p.success) return { ok: false, error: "invalidInput" };
  if (!(await deps.isSuperadmin())) return { ok: false, error: "forbidden" };
  const { id, action } = p.data;
  const r =
    action === "delete"
      ? await deps.remove(id)
      : await deps.setRead(id, action === "markRead" ? deps.now().toISOString() : null);
  if (r.error) return { ok: false, error: "generic" };
  if (!r.data || r.data.length === 0) return { ok: false, error: "notFound" };
  return { ok: true };
}
