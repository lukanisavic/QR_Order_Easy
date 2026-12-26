"use client";
/**
 * „Pozovi konobara“ (AS-114) i „Želim da platim“ → kartica / keš (AS-115): stanje (`useServiceRequests`, živi dok je meni
 * otvoren) i ekrani stavki Konobar i Plati (`ServicePanel`).
 * Šalje zahtjev osoblju preko server akcije (RPC); gostu potvrđuje da je zahtjev poslat.
 * F093/F146: isti zahtjev ne može ponovo prije 60 s (server je izvor istine; ovdje dugme pokazuje odbrojavanje,
 * kartica i keš dijele limit; pamti se u localStorage da preživi osvježavanje stranice).
 */
import { useEffect, useRef, useState, useTransition } from "react";
import { createServiceRequestAction } from "@/app/m/[token]/actions";
import { GuestPanel } from "@/components/guest/panel";
import { gt } from "@/lib/guest/t";
import { CARD, PanelIcon, PRIMARY, SECONDARY } from "@/components/guest/ui";
import { tableText } from "@/lib/guest/table-text";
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

const viewOf = (kind: ServiceKind): ServiceView => (kind === "waiter" ? "waiter" : "pay");

function errorText(e: ServiceRequestError): string {
  if (e === "network") return gt("serviceErrNetwork");
  if (e === "table_inactive" || e === "venue_disabled" || e === "table_not_found") return gt("serviceErrInactive");
  return gt("serviceErrGeneric");
}

export type ServiceView = "waiter" | "pay";

export function useServiceRequests(token: string) {
  const [choosing, setChoosing] = useState(false);
  const [sent, setSent] = useState<"waiter" | "pay" | "payAlready" | null>(null);
  // koja je metoda plaćanja zaista poslata (druga je samo zaključana zajedničkim limitom)
  const [payKind, setPayKind] = useState<ServiceKind | null>(null);
  const [error, setError] = useState<{ view: ServiceView; text: string } | null>(null);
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
        setError({ view: viewOf(kind), text: gt("serviceErrNetwork") });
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
        setError({ view: viewOf(kind), text: errorText(res.error) });
      }
    });
  }

  function openPay() {
    setError(null);
    setChoosing(true);
  }

  return { choosing, setChoosing, sent, error, pending, left, payKind, payLabel, send, openPay };
}

const PAY_ICONS = {
  pay_card: "M5.5 5.5h13a2.5 2.5 0 0 1 2.5 2.5v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16V8a2.5 2.5 0 0 1 2.5-2.5ZM3 10H21M7 15H10",
  pay_cash: "M2.5 6.5h19v11h-19ZM12 9.3a2.7 2.7 0 1 0 0 5.4a2.7 2.7 0 0 0 0-5.4M5.5 9.5v.01M18.5 14.5v.01",
} as const;
const BELL = "M4 17H20M5.5 17C5.5 12.5 8 9.5 12 9.5C16 9.5 18.5 12.5 18.5 17M12 9.5V7.5M10.5 7.5H13.5M3 20H21";

type PanelProps = { service: ReturnType<typeof useServiceRequests>; view: ServiceView; tableName?: string; onClose: () => void };

export function ServicePanel({ service, view, tableName, onClose }: PanelProps) {
  const { choosing, setChoosing, sent, error, pending, left, payKind, payLabel, send } = service;
  const title = gt(view === "waiter" ? "waiterTitle" : "servicePay");
  const confirmed = sent !== null && (view === "waiter") === (sent === "waiter");
  // kad potvrda istekne dok je gost na ekranu, izbor se vraća (inače bi ostao samo naslov)
  const choice = view === "pay" && (choosing || !confirmed);
  const table = tableName ? tableText(tableName) : "";

  return (
    <GuestPanel title={title} testId={`${view}-panel`} closeTestId={`${view}-close`} onClose={onClose}>
      <section className={`${CARD} px-5 py-8 text-center`} data-testid="service-buttons">
        <PanelIcon d={view === "waiter" ? BELL : PAY_ICONS.pay_card} />

        {confirmed && (
          // dok dugme samo piše „Konobar je pozvan ✓ (0:59)“, potvrda ostaje za čitač ekrana da se isti tekst ne vidi dva puta
          <p role="status" className={view === "waiter" && left("waiter") > 0 ? "sr-only" : "mt-3 text-xl font-bold leading-snug"} data-testid="service-confirmation">
            {sent === "waiter"
              ? gt("serviceWaiterSent")
              : sent === "pay"
                ? gt("servicePaySent")
                : gt("servicePayAlready").replace("{time}", formatCountdown(Math.max(left("pay_card"), left("pay_cash"))))}
          </p>
        )}

        {view === "waiter" && (
          <>
            <p className="mt-2 text-[17px] leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
              {confirmed && table ? gt("waiterCalled").replace("{table}", table) : gt("waiterIntro")}
            </p>
            <button
              type="button"
              className={`${left("waiter") > 0 ? SECONDARY : PRIMARY} mt-6 min-h-[54px]`}
              data-testid="call-waiter"
              disabled={pending || left("waiter") > 0}
              data-cooldown={left("waiter") > 0 ? left("waiter") : undefined}
              onClick={() => send("waiter")}
            >
              {left("waiter") > 0 ? `${gt("serviceWaiterSent")} (${formatCountdown(left("waiter"))})` : gt("serviceWaiter")}
            </button>
          </>
        )}

        {view === "pay" && !choice && (
          <p className="mt-2 text-[17px] leading-relaxed text-muted-foreground">
            {sent === "pay" && payKind ? gt(payKind === "pay_card" ? "payComingCard" : "payComingCash") : gt("payComing")}
          </p>
        )}

        {choice && (
          <div className="mt-2" role="group" aria-label={gt("servicePayChoose")} data-testid="pay-choice">
            {!confirmed && (
              <>
                <p className="text-xl font-bold">{gt("servicePayChoose")}</p>
                <p className="mt-1 text-[17px] leading-relaxed text-muted-foreground">{gt("payIntro")}</p>
              </>
            )}
            <div className="mt-5 grid grid-cols-2 gap-3.5">
              {(["pay_card", "pay_cash"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={`flex min-h-[140px] cursor-pointer flex-col items-center justify-center gap-3 rounded-[18px] border-[1.5px] border-foreground px-2 py-3 font-bold leading-tight disabled:cursor-default ${left(k) > 0 ? "bg-secondary text-[15px]" : "bg-white text-[19px]"}`}
                  data-testid={k === "pay_card" ? "pay-card" : "pay-cash"}
                  disabled={pending || left(k) > 0}
                  onClick={() => send(k)}
                >
                  <PanelIcon d={PAY_ICONS[k]} size={44} />
                  <span>{payLabel(k, gt(k === "pay_card" ? "servicePayCard" : "servicePayCash"))}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              className="mt-4 cursor-pointer rounded-xl px-4 text-base font-medium text-muted-foreground underline underline-offset-4"
              data-testid="pay-cancel"
              onClick={() => {
                setChoosing(false);
                onClose();
              }}
            >
              {gt("servicePayCancel")}
            </button>
          </div>
        )}

        {error?.view === view && (
          <p role="alert" className="mt-4 rounded-xl border-[1.5px] border-destructive bg-white px-4 py-3 text-base font-medium text-destructive" data-testid="service-error">
            {error.text}
          </p>
        )}
      </section>
    </GuestPanel>
  );
}
