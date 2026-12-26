/** F216: zamjenski znak (šoljica) kad lokal nema logo ili se logo ne učita. */
export function GuestMark() {
  return (
    <svg aria-hidden="true" width="58" height="58" viewBox="0 0 58 58" fill="none" data-testid="venue-logo-fallback" className="shrink-0">
      <circle cx="29" cy="29" r="28" fill="#3b2015" />
      <path d="M17 26H37V33C37 38.5 33 42 27 42C21 42 17 38.5 17 33Z" fill="#f3f1ea" />
      <path d="M37 28H40C46 28 46 37 36 36.5" stroke="#f3f1ea" strokeWidth="2.6" />
      <path d="M23 21C21 18 25 17 23 13M30 21C28 18 32 17 30 13" stroke="#f3f1ea" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
