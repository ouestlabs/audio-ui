import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MARK_BOX, MARK_LOBES, MARK_STROKE } from "./index.ts";
import { listenForSound, tapSpeakers } from "./listen.ts";
import { addMark, holdSway, type Sway } from "./sway.ts";

// Taps the speakers as the page loads, before anything sounds, so the marks
// can play while sound comes out (nothing on the server).
tapSpeakers();

const SVG = "http://www.w3.org/2000/svg";

/** The name, set as audio.js sets its own: the mark, the word in Geist (`--font-wordmark`), heavy and tight, `/ui` close after it in the regular weight, then the app's tag. */
const WORDMARK_CLASS =
  "flex shrink-0 select-none items-center font-[650] font-wordmark leading-none";
/** The mark's box, as wide as a letter, the live canvas over it taller than it. */
const LOGO_CLASS = "logo relative me-2 aspect-[96/101] w-[.92em] flex-none";
const STILL_CLASS = "block size-full overflow-visible";
const CANVAS_CLASS =
  "pointer-events-none absolute top-1/2 left-0 h-[168%] w-full -translate-y-1/2";
const WORD_CLASS = "tracking-[-0.05em]";
const SLASH_CLASS = "font-normal tracking-[-0.02em]";
const TAG_CLASS =
  "ms-3 rounded-md border px-1.5 py-0.5 font-medium font-sans text-muted-foreground text-xs tracking-normal";

/**
 * Each live wordmark, by where it sits: audio.js's module takes the static
 * mark out once it has drawn and keeps drawing, so a wordmark is made by hand
 * once, and moved in and out of the page as its place comes and goes. React
 * never owns what the module takes apart, and no place makes a second one.
 */
const made = new Map<string, HTMLSpanElement>();

let listening = false;
/** The marks play while the page sounds, from the first wordmark on, for as long as the page lasts. */
function listen() {
  if (listening) {
    return;
  }
  listening = true;
  let release: (() => void) | undefined;
  listenForSound((sounding) => {
    release?.();
    release = sounding ? holdSway("play") : undefined;
  });
}

/**
 * The wordmark audio.js's module draws on: a `.logo` holding the static `svg`
 * and a hidden `canvas`, then the word and the tag. (`appendChild`: the
 * Workers types an app may build with give `append` to HTMLRewriter's elements.)
 */
function makeWordmark(tag: string | undefined) {
  const wordmark = document.createElement("span");
  wordmark.setAttribute("aria-hidden", "true");
  const logo = document.createElement("span");
  logo.className = LOGO_CLASS;
  const svg = document.createElementNS(SVG, "svg");
  for (const [name, value] of Object.entries({
    "aria-hidden": "true",
    class: STILL_CLASS,
    fill: "currentColor",
    stroke: "currentColor",
    "stroke-width": String(MARK_STROKE),
    viewBox: MARK_BOX,
  })) {
    svg.setAttribute(name, value);
  }
  for (const d of MARK_LOBES) {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", d);
    svg.appendChild(path);
  }
  const canvas = document.createElement("canvas");
  canvas.hidden = true;
  canvas.className = CANVAS_CLASS;
  logo.appendChild(svg);
  logo.appendChild(canvas);
  const word = document.createElement("span");
  word.className = WORD_CLASS;
  const slash = document.createElement("span");
  slash.className = SLASH_CLASS;
  slash.textContent = "/ui";
  word.appendChild(document.createTextNode("audio"));
  word.appendChild(slash);
  wordmark.appendChild(logo);
  wordmark.appendChild(word);
  if (tag) {
    const chip = document.createElement("span");
    chip.className = TAG_CLASS;
    chip.textContent = tag;
    wordmark.appendChild(chip);
  }
  return wordmark;
}

/** The wordmark as the server draws it, and as the page shows it until the live one takes its place. */
function StillWordmark({
  className,
  tag,
}: {
  className: string;
  tag?: string;
}) {
  return (
    <span aria-hidden className={className}>
      <span className={LOGO_CLASS}>
        <svg
          aria-hidden="true"
          className={STILL_CLASS}
          fill="currentColor"
          stroke="currentColor"
          strokeWidth={MARK_STROKE}
          viewBox={MARK_BOX}
        >
          {MARK_LOBES.map((d) => (
            <path d={d} key={d} />
          ))}
        </svg>
      </span>
      <span className={WORD_CLASS}>
        audio
        <span className={SLASH_CLASS}>/ui</span>
      </span>
      {tag ? <span className={TAG_CLASS}>{tag}</span> : null}
    </span>
  );
}

/**
 * The audio/ui wordmark with audio.js's mark drawn live by their module:
 * hovered, the mark copies the pointer's sideways moves; dragged, the whole
 * wordmark is its handle and the mark turns; the tab's icon follows it. Where
 * WebGL is missing, the static mark stays. It moves with what the page does,
 * as audio.js's does: it plays while sound comes out, and shows what an app
 * says it does (`useSway`). Its size and color are the text's (`className`),
 * `tag` names the app after the word, and `slot` where it sits, a live one
 * each, when a page shows more than one.
 */
export function Wordmark({
  className,
  slot = "wordmark",
  tag,
}: {
  className?: string;
  slot?: string;
  tag?: string;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const [live, setLive] = useState(false);
  const look = className ? `${WORDMARK_CLASS} ${className}` : WORDMARK_CLASS;
  useLayoutEffect(() => {
    const into = host.current;
    if (!into) {
      return;
    }
    let wordmark = made.get(slot);
    const first = !wordmark;
    if (!wordmark) {
      wordmark = makeWordmark(tag);
      made.set(slot, wordmark);
    }
    const shown = wordmark;
    shown.className = look;
    into.appendChild(shown);
    setLive(true);
    if (first) {
      // Loaded after the page: where WebGL is missing, the static mark stays.
      import("./audiojs/mark.js").then((module) => {
        const it = module.mark(shown);
        if (it) {
          addMark(module, it);
          listen();
        }
      });
    }
    return () => {
      shown.remove();
    };
  }, [look, slot, tag]);
  return (
    <span className="contents" ref={host}>
      {live ? null : <StillWordmark className={look} tag={tag} />}
    </span>
  );
}

/** Shows `sway` on every wordmark while it is given, unless something stronger holds: what the app does, such as `play` while its transport runs. */
export function useSway(sway: Sway | false | null | undefined) {
  useEffect(() => (sway ? holdSway(sway) : undefined), [sway]);
}
