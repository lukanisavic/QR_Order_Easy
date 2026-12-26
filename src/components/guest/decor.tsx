/**
 * F216: blagi ukras u uglovima (design/Main.dc.html). Ugrađeni SVG, bez fajlova: ne utiče na LCP ni na raspored.
 * Stoji iza sadržaja; roditelj mora biti `relative isolate` ili `fixed`.
 *
 * F217: na ekranima sa naslovom (spisak, Korpa, Moje, Konobar, Plati) nema gornjih uglova (`top={false}`, a za spisak
 * pravilo `.guest-subscreen` u globals.css), da ukras ne prelazi preko naslova i teksta.
 */
export function GuestDecor({ top = true }: { top?: boolean }) {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" data-testid="guest-decor">
      {top && (
      <div data-decor="top">
      <svg width="138" height="140" viewBox="0 0 138 140" fill="none" className="absolute left-0 top-0">
        <path d="M0 0H138C128 46 96 58 62 70C30 82 24 118 0 132Z" fill="#e6e3d6" />
        <g stroke="#c3bda6" strokeWidth="1.4" strokeLinecap="round">
          <path d="M18 118C34 84 58 52 96 26" />
          <path d="M36 86C22 80 16 68 18 54C32 58 40 70 36 86Z" />
          <path d="M54 62C40 52 38 40 44 28C56 36 60 48 54 62Z" />
          <path d="M50 68C64 72 78 68 86 56C72 50 58 54 50 68Z" />
          <path d="M74 42C88 46 100 42 108 30C94 24 82 28 74 42Z" />
        </g>
      </svg>
      <svg width="98" height="132" viewBox="292 0 98 132" fill="none" className="absolute right-0 top-0">
        <path d="M390 0V96C362 92 352 66 326 52C302 40 290 20 292 0Z" fill="#e6e3d6" />
        <g stroke="#c3bda6" strokeWidth="1.4" strokeLinecap="round">
          <path d="M372 128C358 92 344 66 312 38" />
          <path d="M362 100C376 92 380 80 376 66C364 72 358 86 362 100Z" />
          <path d="M350 78C336 80 324 74 318 62C332 58 344 64 350 78Z" />
          <path d="M336 58C348 48 350 36 344 24C332 32 328 46 336 58Z" />
        </g>
      </svg>
      </div>
      )}
      <svg width="390" height="424" viewBox="0 420 390 424" fill="none" className="absolute bottom-0 left-0 w-full" preserveAspectRatio="none">
        <path d="M390 420C340 440 318 500 262 520C196 544 150 520 96 566C52 604 36 660 0 676V844H390Z" fill="#e9e6da" />
      </svg>
    </div>
  );
}
