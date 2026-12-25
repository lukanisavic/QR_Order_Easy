import { NARROW, WIDE, bubbleRect, walkKeyframes, type Point, type SceneLayout, type SceneState } from "@/lib/landing/scene";

/** F212 (AS-195): crtež terase (design/Pocetna.dc.html). Čisti SVG + CSS; stanje se mijenja atributom data-scene. */
export type BubbleText = { call: string; ordered: string };

const SKIN = "#E9BE96";
const HAIR = "M-10.5 -1C-11 -9 -5 -12 1 -11.5C8 -11 11 -6 10 0C5 -1 3 -5 1 -6C-2 -3 -7 -2 -10.5 -1Z";
const STATES: readonly SceneState[] = ["before", "after"];

function Guest({ x, y, shirt, hair }: { x: number; y: number; shirt: string; hair: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-13 34C-13 18 -9 11 0 11C9 11 13 18 13 34Z" fill={shirt} />
      <circle r="10" fill={SKIN} />
      <path d={HAIR} fill={hair} />
    </g>
  );
}

function Table({ at, index }: { at: Point; index: number }) {
  return (
    <g data-table={index} transform={`translate(${at[0] - 85} ${at[1] - 82})`}>
      <ellipse cx="85" cy="118" rx="62" ry="22" fill="#000" opacity=".18" />
      <Guest x={52} y={42} shirt="#3E5C86" hair="#2A1A12" />
      <Guest x={118} y={42} shirt="#B9552F" hair="#4A2B17" />
      <g className="scene-busy">
        <path className="scene-wave" style={{ animationDelay: `${index * -0.23}s` }} d="M106 60C100 46 99 34 101 20" stroke={SKIN} strokeWidth="7" strokeLinecap="round" fill="none" />
      </g>
      <path d="M80 84H90V122H80Z" fill="#7A5230" />
      <ellipse cx="85" cy="124" rx="24" ry="7" fill="#7A5230" />
      <ellipse cx="85" cy="84" rx="56" ry="23" fill="#D9A56B" />
      <ellipse cx="85" cy="80" rx="56" ry="23" fill="#F3E3CB" />
      {/* poručeno: telefon i kafa na stolu */}
      <g className="scene-calm">
        <path d="M62 72L74 69L80 81L68 84Z" fill="#0E1726" />
        <path d="M64.5 73.2L73 71.2L77.3 80L69 82Z" fill="#F2A01E" />
        <path d="M96 68H108V78C108 82 96 82 96 78Z" fill="#fff" />
        <ellipse cx="102" cy="68" rx="6" ry="2.5" fill="#6B3E1F" />
      </g>
      <Guest x={30} y={84} shirt="#4E7A5E" hair="#1D1512" />
      <Guest x={140} y={84} shirt="#8A6AA8" hair="#6B4023" />
    </g>
  );
}

function Bubble({ at, layout, text, index }: { at: Point; layout: SceneLayout; text: BubbleText; index: number }) {
  const r = bubbleRect(at, layout.bubbleWidth);
  return (
    <g data-bubble={index}>
      {STATES.map((state) => {
        const fill = state === "before" ? "#F2A01E" : "#FFFFFF";
        return (
          <g key={state} data-bubble-state={state} className={state === "before" ? "scene-busy" : "scene-calm"}>
            <rect x={r.x1} y={r.y1} width={layout.bubbleWidth} height={r.y2 - r.y1} rx="12" fill={fill} />
            <path d={`M${at[0] - 7} ${r.y2 - 1}L${at[0]} ${r.y2 + 7}L${at[0] + 7} ${r.y2 - 1}Z`} fill={fill} />
            <text x={at[0]} y={r.y1 + 22.5} textAnchor="middle" fontSize={layout.bubbleFont} fontWeight="700" fill="#0E1726">
              {state === "before" ? text.call : text.ordered}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/** Konobar; tačka (0, 0) su stopala. */
function Waiter() {
  return (
    <g transform="translate(-30 -99)">
      <ellipse cx="30" cy="99" rx="20" ry="6" fill="#000" opacity=".2" />
      <path d="M22 66H29V98H22ZM32 66H39V98H32Z" fill="#0E1726" />
      <path d="M15 70C15 42 19 30 30 30C41 30 46 42 46 70Z" fill="#fff" />
      <path d="M20 50H41V78H20Z" fill="#F2A01E" />
      <path d="M43 42L54 34" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
      <ellipse cx="55" cy="29" rx="15" ry="4.5" fill="#C9D0DB" />
      <path d="M48 18H55V28H48ZM57 20H63V28H57Z" fill="#F6D9A8" />
      <circle cx="30" cy="17" r="11" fill={SKIN} />
      <path d="M18.5 15C18 5 25 3 31 4C39 5 42 10 41 16C36 15 33 11 31 10C28 13 23 14 18.5 15Z" fill="#2A1A12" />
    </g>
  );
}

function Plant({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy="20" rx="17" ry="6" fill="#000" opacity=".18" />
      <path d="M0 -4C-22 -10 -22 -30 -12 -34C-10 -46 6 -48 10 -36C22 -34 22 -12 0 -4Z" fill="#4E7A5E" />
      <path d="M0 -2V-28M0 -14L-8 -22M0 -18L8 -28" stroke="#35584A" strokeWidth="2" fill="none" />
      <path d="M-12 -2H12L9 20H-9Z" fill="#B9552F" />
    </g>
  );
}

function Floor({ id }: { id: SceneLayout["id"] }) {
  if (id === "narrow") {
    return (
      <g>
        <path d="M195 52L388 158V452L195 550L2 452V158Z" fill="#8A5B34" />
        <path d="M195 40L388 146V440L195 538L2 440V146Z" fill="#C08A55" />
        <path d="M60 108L330 108M2 180H388M2 252H388M2 324H388M2 396H388M50 464H340M130 506H260" stroke="#A97644" strokeWidth="1.5" />
      </g>
    );
  }
  return (
    <g>
      <path d="M360 64L716 264V444L360 639L4 444V264Z" fill="#8A5B34" />
      <path d="M360 50L716 250V430L360 625L4 430V250Z" fill="#C08A55" />
      <path d="M254 110H466M147 170H573M40 230H680M4 290H716M4 350H716M4 410H716M70 466H650M172 522H548M274 578H446" stroke="#A97644" strokeWidth="1.5" />
      {/* zid lokala sa osvijetljenim prozorima */}
      <path d="M470 112L690 236V190L470 66Z" fill="#26344E" />
      <path d="M470 66L500 48L720 172L690 190Z" fill="#F3E3CB" />
      <path d="M500 93L516 102V121L500 112ZM540 116L556 125V144L540 135ZM580 138L596 147V166L580 157ZM620 161L636 170V189L620 180ZM656 181L672 190V209L656 200Z" fill="#F2A01E" />
      <Plant x={44} y={336} />
      <Plant x={668} y={424} />
      <Plant x={136} y={192} />
    </g>
  );
}

function Scene({ layout, texts, className }: { layout: SceneLayout; texts: readonly BubbleText[]; className: string }) {
  const walks = STATES.map((state) => {
    const name = `walk-${layout.id}-${state}`;
    return { state, name, start: layout.paths[state][0], ...walkKeyframes(name, layout.paths[state], state) };
  });
  return (
    <svg data-scene-layout={layout.id} viewBox={layout.viewBox} aria-hidden="true" focusable="false" className={className}>
      <style>{walks.map((w) => w.css).join("")}</style>
      <Floor id={layout.id} />
      {layout.tables.map((at, i) => (
        <Table key={i} at={at} index={i} />
      ))}
      {walks.map((w) => (
        <g key={w.state} data-waiter={w.state} className={w.state === "before" ? "scene-busy" : "scene-calm"}>
          <g className="scene-walk" style={{ transform: `translate(${w.start[0]}px, ${w.start[1]}px)`, animationName: w.name, animationDuration: `${w.seconds}s` }}>
            <g className={w.state === "before" ? "scene-step-fast" : "scene-step"}>
              <g transform={`scale(${layout.waiterScale})`}>
                <Waiter />
              </g>
            </g>
          </g>
        </g>
      ))}
      {/* oblačići su posljednji sloj: ništa ih ne pokriva */}
      {layout.tables.map((at, i) => (
        <Bubble key={i} at={at} index={i} layout={layout} text={texts[i]} />
      ))}
    </svg>
  );
}

/** Na telefonu je poseban raspored (dva reda po dva stola), da oblačići ostanu čitljivi. */
export function VenueArt({ texts }: { texts: readonly BubbleText[] }) {
  return (
    <>
      <Scene layout={WIDE} texts={texts} className="hidden h-auto w-full sm:block" />
      <Scene layout={NARROW} texts={texts} className="mx-auto block h-auto w-full max-w-[460px] sm:hidden" />
    </>
  );
}
