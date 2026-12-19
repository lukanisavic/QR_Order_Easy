"use client";
/**
 * GuestLoadError — prikazuje se kad se meni ne može učitati (greška baze/mreže),
 * za razliku od „QR kod nije pronađen“ koji važi samo za nepostojeći token.
 */
import { useRouter } from "next/navigation";
import { gt } from "@/lib/guest/t";

export function GuestLoadError() {
  const router = useRouter();
  return (
    <main className="flex min-h-screen items-center justify-center p-6" data-testid="guest-load-error">
      <section className="max-w-sm text-center">
        <p className="mb-4 text-muted-foreground" role="alert">
          {gt("loadError")}
        </p>
        <button
          type="button"
          className="rounded-md border px-4 py-2 font-medium"
          onClick={() => router.refresh()}
        >
          {gt("retry")}
        </button>
      </section>
    </main>
  );
}
