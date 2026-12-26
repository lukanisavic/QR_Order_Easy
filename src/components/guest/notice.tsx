/** F216: ekrani bez menija (pogrešan ili neaktivan kod, zatvoren lokal, greška učitavanja) u izgledu menija. */
import type { ReactNode } from "react";
import { GuestMark } from "@/components/guest/mark";

type Props = { testId: string; title?: string; children: ReactNode };

export function GuestNotice({ testId, title, children }: Props) {
  return (
    <main className="flex min-h-dvh w-full items-center justify-center p-5" data-testid={testId}>
      <section className="flex w-full max-w-sm flex-col items-center rounded-[20px] border-[1.5px] border-foreground bg-card px-6 py-8 text-center">
        <GuestMark />
        {title && <h1 className="mt-4 text-2xl font-extrabold">{title}</h1>}
        <div className="mt-3 text-[17px] leading-relaxed text-muted-foreground">{children}</div>
      </section>
    </main>
  );
}
