"use client";
/**
 * ServiceButtons — „Pozovi konobara“ (AS-114) i „Želim da platim“ → kartica / keš (AS-115).
 * Šalje zahtjev osoblju preko server akcije (RPC); gostu potvrđuje da je zahtjev poslat.
 * F093/F146: isti zahtjev ne može ponovo prije 60 s (server je izvor istine; ovdje dugme pokazuje odbrojavanje,
 * kartica i keš dijele limit; pamti se u localStorage da preživi osvježavanje stranice).
 */
import { useEffect, useRef, useState, useTransition } from "react";
import { createServiceRequestAction } from "@/app/m/[token]/actions";
import { gt } from "@/lib/guest/t";
import { getDeviceToken } from "@/lib/guest/order";
import {
  SERVICE_COOLDOWN_SECONDS,
  cooldownRemaining,
  formatCountdown,
  type ServiceKind,
  type ServiceRequestError,
} from "@/lib/guest/service";

type Ends = Partial<Record<ServiceKind, number>>;
const kindKey = (token: string) => `qr-svc-paykind:${token}`;
const cdKey = (token: string, kind: ServiceKind) => `qr-svc-cd:${token}:${kind}`;

function loadEnds(token: string): Ends {
  const out: Ends = {};
  try {
    for (const k of ["waiter", "pay_card", "pay_cash"] as const) {
      const v = Number(window.localStorage.getItem(cdKey(token, k)));
      // kraj dalji od 60 s znači da je sat skočio unazad: svesti na 60 s
      if (v > Date.now()) out[k] = Math.min(v, Date.now() + SERVICE_COOLDOWN_SECONDS * 1000);
    }
  } catch {
    /* localStorage nedostupan — server svejedno čuva ograničenje */
  }
  return out;
}

function loadPayKind(token: string): ServiceKind | null {
  try {
    const v = window.localStorage.getItem(kindKey(token));
    return v === "pay_card" || v === "pay_cash" ? v : null;
  } catch {
    return null;
  }
}

function errorText(e: ServiceRequestError): string {
  if (e === "network") return gt("serviceErrNetwork");
  if (e === "table_inactive" || e === "venue_disabled" || e === "table_not_found") return gt("serviceErrInactive");
  return gt("serviceErrGeneric");
}

export function ServiceButtons({ token }: { token: string }) {
  const [choosing, setChoosing] = useState(false);
  const [sent, setSent] = useState<"waiter" | "pay" | "payAlready" | null>(null);
  // koja je metoda plaćanja zaista poslata (druga je samo zaključana zajedničkim limitom)
  const [payKind, setPayKind] = useState<ServiceKind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [ends, setEnds] = useState<Ends>({});
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage je dostupan tek nakon montiranja (SSR)
    setEnds(loadEnds(token));
    setPayKind(loadPayKind(token));
  }, [token]);

  const endsRef = useRef<Ends>({});
  useEffect(() => {
    endsRef.current = ends;
  }, [ends]);

  const anyActive = Object.values(ends).some((e) => cooldownRemaining(e, now) > 0);
  useEffect(() => {
    if (!anyActive) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      // sat unazad: nijedan kraj ne smije biti dalji od 60 s
      const cap = t + SERVICE_COOLDOWN_SECONDS * 1000;
      setEnds((e) => {
        if (!Object.values(e).some((v) => v !== undefined && v > cap)) return e;
        const next: Ends = {};
        for (const [k, v] of Object.entries(e) as [ServiceKind, number][]) {
          next[k] = Math.min(v, cap);
          try {
            window.localStorage.setItem(cdKey(token, k), String(next[k]));
          } catch {
            /* ignore */
          }
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [anyActive, token]);

  const left = (k: ServiceKind) => cooldownRemaining(ends[k], now);

  // potvrda nestaje kad odbrojavanje istekne
  const confirmLeft = sent === "waiter" ? left("waiter") : Math.max(left("pay_card"), left("pay_cash"));
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- potvrda se uklanja kad istekne odbrojavanje
    if (sent && confirmLeft <= 0) setSent(null);
  }, [sent, confirmLeft]);

  function startCooldown(kind: ServiceKind, seconds: number) {
    const end = Date.now() + seconds * 1000;
    setNow(Date.now());
    // F146: kartica i keš dijele isti limit (AS-173) — oba dugmeta se zaključavaju zajedno
    const kinds: ServiceKind[] = kind === "waiter" ? ["waiter"] : ["pay_card", "pay_cash"];
    setEnds((e) => ({ ...e, ...Object.fromEntries(kinds.map((k) => [k, end])) }));
    try {
      for (const k of kinds) window.localStorage.setItem(cdKey(token, k), String(end));
    } catch {
      /* ignore */
    }
  }

  function payLabel(k: "pay_card" | "pay_cash", idle: string) {
    if (left(k) <= 0) return idle;
    const head = payKind === k ? gt("serviceSentShort") : gt("servicePayBlocked");
    return `${head} (${formatCountdown(left(k))})`;
  }

  function send(kind: ServiceKind) {
    setError(null);
    setSent(null); // stara potvrda se briše pri svakom slanju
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
        if (kind !== "waiter") {
          setPayKind(kind);
          try {
            window.localStorage.setItem(kindKey(token), kind);
          } catch {
            /* ignore */
          }
        }
        startCooldown(kind, SERVICE_COOLDOWN_SECONDS);
      } else if (res.error === "cooldown") {
        const activeLocally = kind !== "waiter" && (["pay_card", "pay_cash"] as const).some((k) => cooldownRemaining(endsRef.current[k], Date.now()) > 0);
        startCooldown(kind, res.retryAfter ?? SERVICE_COOLDOWN_SECONDS);
        setChoosing(false);
        // neposlata metoda se ne označava kao poslata: gost samo saznaje da je zahtjev već poslat
        // F160: ako lokalno nismo znali za aktivan limit, zapamćena vrsta je zastarjela — obrisati je
        if (kind !== "waiter" && !activeLocally) {
          setPayKind(null);
          try {
            window.localStorage.removeItem(kindKey(token));
          } catch {
            /* ignore */
          }
        }
        setSent(kind === "waiter" ? "waiter" : "payAlready");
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
          disabled={pending || left("waiter") > 0}
          data-cooldown={left("waiter") > 0 ? left("waiter") : undefined}
          onClick={() => send("waiter")}
        >
          {left("waiter") > 0 ? `${gt("serviceWaiterSent")} (${formatCountdown(left("waiter"))})` : gt("serviceWaiter")}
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
              disabled={pending || left("pay_card") > 0}
              onClick={() => send("pay_card")}
            >
              {payLabel("pay_card", gt("servicePayCard"))}
            </button>
            <button
              type="button"
              className="rounded-md border px-3 py-2 text-sm disabled:opacity-60"
              data-testid="pay-cash"
              disabled={pending || left("pay_cash") > 0}
              onClick={() => send("pay_cash")}
            >
              {payLabel("pay_cash", gt("servicePayCash"))}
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
          {sent === "waiter"
            ? gt("serviceWaiterSent")
            : sent === "pay"
              ? gt("servicePaySent")
              : gt("servicePayAlready").replace("{time}", formatCountdown(Math.max(left("pay_card"), left("pay_cash"))))}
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
