"use client";
/**
 * ServiceButtons — „Pozovi konobara“ (AS-114) i „Želim da platim“ → kartica / keš (AS-115).
 * Šalje zahtjev osoblju preko server akcije (RPC); gostu potvrđuje da je zahtjev poslat.
 * Ponovni slanje ograničenje (1 min) je F093.
 */
import { useState, useTransition } from "react";
import { createServiceRequestAction } from "@/app/m/[token]/actions";
import { gt } from "@/lib/guest/t";
import { getDeviceToken } from "@/lib/guest/order";
import type { ServiceKind, ServiceRequestError } from "@/lib/guest/service";

function errorText(e: ServiceRequestError): string {
  if (e === "network") return gt("serviceErrNetwork");
  if (e === "table_inactive" || e === "venue_disabled" || e === "table_not_found") return gt("serviceErrInactive");
  return gt("serviceErrGeneric");
}

export function ServiceButtons({ token }: { token: string }) {
  const [choosing, setChoosing] = useState(false);
  const [sent, setSent] = useState<"waiter" | "pay" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function send(kind: ServiceKind) {
    setError(null);
    startTransition(async () => {
      let res;
      try {
        res = await createServiceRequestAction({ token, deviceToken: getDeviceToken(), kind });
      } catch {
        setError(gt("serviceErrNetwork"));
        return;
      }
      if (res.ok) {
        setSent(kind === "waiter" ? "waiter" : "pay");
        setChoosing(false);
      } else {
        setError(errorText(res.error));
      }
    });
  }

  return (
    <section className="mb-3" data-testid="service-buttons">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-full border bg-background px-4 py-2 text-sm font-medium disabled:opacity-60"
          data-testid="call-waiter"
          disabled={pending}
          onClick={() => send("waiter")}
        >
          {gt("serviceWaiter")}
        </button>
        <button
          type="button"
          className="rounded-full border bg-background px-4 py-2 text-sm font-medium disabled:opacity-60"
          data-testid="want-to-pay"
          disabled={pending}
          onClick={() => {
            setError(null);
            setChoosing(true);
          }}
        >
          {gt("servicePay")}
        </button>
      </div>

      {choosing && (
        <div className="mt-2 rounded-md border p-3" role="group" aria-label={gt("servicePayChoose")} data-testid="pay-choice">
          <p className="mb-2 text-sm">{gt("servicePayChoose")}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="rounded-md border px-3 py-2 text-sm disabled:opacity-60"
              data-testid="pay-card"
              disabled={pending}
              onClick={() => send("pay_card")}
            >
              {gt("servicePayCard")}
            </button>
            <button
              type="button"
              className="rounded-md border px-3 py-2 text-sm disabled:opacity-60"
              data-testid="pay-cash"
              disabled={pending}
              onClick={() => send("pay_cash")}
            >
              {gt("servicePayCash")}
            </button>
            <button
              type="button"
              className="rounded-md px-3 py-2 text-sm text-muted-foreground"
              data-testid="pay-cancel"
              onClick={() => setChoosing(false)}
            >
              {gt("servicePayCancel")}
            </button>
          </div>
        </div>
      )}

      {sent && (
        <p role="status" className="mt-2 text-sm font-medium" data-testid="service-confirmation">
          {sent === "waiter" ? gt("serviceWaiterSent") : gt("servicePaySent")}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive" data-testid="service-error">
          {error}
        </p>
      )}
    </section>
  );
}
