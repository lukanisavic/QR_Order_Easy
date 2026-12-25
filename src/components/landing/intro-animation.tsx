"use client";

/**
 * AS-209: animacija učitavanja (design/Ucitavanje.dc.html). Uključuje je mala skripta koja se izvrši čim stigne HTML,
 * pri svakom otvaranju i osvježavanju početne; sadržaj stranice je ispod sloja od početka. Promjena jezika, linkovi
 * unutar stranice i povratak iz keša pregledača ne učitavaju nov dokument (ili ga vraćaju kao "back_forward"), pa je ne
 * ponavljaju. Cijelo vrijeme od otvaranja do potpuno vidljive
 * stranice je najviše 1,9 s: ako je stranica sporo stigla, animacija se skraćuje ili preskače.
 */
/** id sloja; pod istim imenom su ranije verzije držale oznaku u localStorage, koju skripta briše. */
export const INTRO_KEY = "qoe-intro";
export const INTRO_DEADLINE_MS = 1900;
export const INTRO_MAX_MS = 1600;
export const INTRO_MIN_MS = 600;

export const INTRO_SCRIPT = `(function(){try{
try{localStorage.removeItem("${INTRO_KEY}")}catch(e){}
var o=document.getElementById("${INTRO_KEY}");
if(!o)return;
var nav=performance.getEntriesByType("navigation")[0];
if(nav&&nav.type==="back_forward")return;
if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
var left=${INTRO_DEADLINE_MS}-performance.now();
if(left<${INTRO_MIN_MS})return;
var ms=Math.round(Math.min(left,${INTRO_MAX_MS}));
o.style.setProperty("--intro-ms",ms+"ms");
o.setAttribute("data-play","");
var end=function(){o.removeAttribute("data-play");removeEventListener("keydown",end);removeEventListener("pagehide",end)};
setTimeout(end,ms);
o.addEventListener("pointerdown",end);
addEventListener("keydown",end);
addEventListener("pagehide",end);
}catch(e){}})()`;

const CORNERS = "M8 30V18A10 10 0 0 1 18 8H30M70 8H82A10 10 0 0 1 92 18V30M8 66V80A10 10 0 0 0 18 90H28";
const OUTLINE = "M19 19H41V41H19ZM59 19H81V41H59ZM19 57H41V79H19ZM46 84C46 71 55 63 67 63C79 63 88 71 88 84ZM40 89H94";

export function IntroAnimation() {
  return (
    <>
      <div id={INTRO_KEY} data-testid="intro" aria-hidden="true" className="intro" suppressHydrationWarning>
        <div className="intro-content flex flex-col items-center gap-[22px]">
          <svg width="200" height="200" viewBox="0 0 100 100" fill="none">
            <g className="intro-fill" fill="#fff">
              <path fillRule="evenodd" d="M22 19H38A3 3 0 0 1 41 22V38A3 3 0 0 1 38 41H22A3 3 0 0 1 19 38V22A3 3 0 0 1 22 19ZM24 24V36H36V24ZM62 19H78A3 3 0 0 1 81 22V38A3 3 0 0 1 78 41H62A3 3 0 0 1 59 38V22A3 3 0 0 1 62 19ZM64 24V36H76V24ZM22 57H38A3 3 0 0 1 41 60V76A3 3 0 0 1 38 79H22A3 3 0 0 1 19 76V60A3 3 0 0 1 22 57ZM24 62V74H36V62Z" />
              <path d="M27.5 27.5H32.5V32.5H27.5ZM67.5 27.5H72.5V32.5H67.5ZM27.5 65.5H32.5V70.5H27.5ZM45 19H50V24H45ZM50 25H55V31H50ZM45 33H50V41H45ZM19 46H25V51H19ZM30 46H41V51H30ZM45 46H50V56H45ZM54 45H60V50H54ZM65 46H71V51H65ZM76 45H81V51H76Z" />
              <circle cx="67" cy="58.5" r="4" />
              <path d="M46 84C46 71 55 63 67 63C79 63 88 71 88 84Z" />
              <rect x="40" y="86.5" width="54" height="5.5" rx="2.75" />
              <path d="M53 79C54.5 73.5 57.5 70 62 68.5" stroke="#0E1726" strokeWidth="2.6" strokeLinecap="round" fill="none" />
            </g>
            <path className="intro-line" pathLength={1} d={OUTLINE} stroke="#F2A01E" strokeWidth="1.2" />
            <path className="intro-line" pathLength={1} d={CORNERS} stroke="#F2A01E" strokeWidth="6" strokeLinecap="round" />
          </svg>
          <div className="intro-name text-[42px] font-bold tracking-[-0.02em] text-white">
            QR Order <span className="inline-block -skew-x-10 text-brand-orange">Easy</span>
          </div>
        </div>
      </div>
      {/* na klijentu (navigacija unutar sajta) skripta se ne izvršava */}
      <script
        type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }}
      />
    </>
  );
}
