"use client";
/**
 * GuestLoadError — prikazuje se kad se meni ne može učitati (greška baze/mreže),
 * za razliku od „QR kod nije pronađen“ koji važi samo za nepostojeći token.
 */
import { useRouter } from "next/navigation";
import { GuestNotice } from "@/components/guest/notice";
import { gt } from "@/lib/guest/t";

export function GuestLoadError() {
  const router = useRouter();
  return (
    <GuestNotice testId="guest-load-error">
      <p className="mb-5" role="alert">
        {gt("loadError")}
      </p>
      <button type="button" className="guest-accent cursor-pointer rounded-xl px-6 text-base font-bold" onClick={() => router.refresh()}>
        {gt("retry")}
      </button>
    </GuestNotice>
  );
}
