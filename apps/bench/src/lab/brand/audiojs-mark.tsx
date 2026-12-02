import { useEffect, useRef } from "react";

const SVG = "http://www.w3.org/2000/svg";

/** The two lobes of the static mark, which stays where WebGL is missing. */
const LOBES = [
  "M0 50.4159C5.08842 50.4159 8.70378 49.9251 17.0681 24.9808C27.8621 -7.20948 35.9058 -10.5986 47.7771 50.4159H0Z",
  "M95.5543 50.416C90.4658 50.416 86.8505 50.9067 78.4862 75.8511C67.6922 108.041 59.6484 111.43 47.7771 50.416H95.5543Z",
];

/**
 * audio.js's wordmark, as it draws it: the mark is a sine through a window,
 * drawn live, which copies the pointer's sideways moves while hovered and turns
 * under a drag. Their mark module wants a plain element holding a `.logo` with
 * the static `svg` and a hidden `canvas`, and removes the `svg` once it has
 * drawn, so the wordmark is made by hand, once, and moved in and out of the
 * page: React never owns what it takes apart.
 */
let wordmark: HTMLAnchorElement | undefined;

function makeWordmark() {
  const link = document.createElement("a");
  link.href = "https://audio.js.org";
  link.target = "_blank";
  link.rel = "noreferrer";
  link.setAttribute("aria-label", "audio.js");
  link.draggable = false;
  link.className =
    "inline-flex select-none items-start font-[650] font-wordmark text-foreground text-xl leading-none no-underline";
  const logo = document.createElement("span");
  logo.className =
    "logo relative mr-[.38em] aspect-[96/101] w-[.92em] flex-none";
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 96 101");
  svg.setAttribute("fill", "currentColor");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "4.5");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "block size-full overflow-visible");
  for (const d of LOBES) {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", d);
    svg.append(path);
  }
  const canvas = document.createElement("canvas");
  canvas.hidden = true;
  canvas.className =
    "pointer-events-none absolute top-1/2 left-0 h-[168%] w-full -translate-y-1/2";
  logo.append(svg, canvas);
  const word = document.createElement("span");
  word.className = "self-baseline tracking-[-0.05em]";
  word.textContent = "audio";
  link.append(logo, word);
  return link;
}

/** audio.js's wordmark, with its animated mark: `audio.js` is built on, and is credited here. */
export function AudioJsMark({ className }: { className?: string }) {
  const host = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const into = host.current;
    if (!into) {
      return;
    }
    let drawn = false;
    if (!wordmark) {
      wordmark = makeWordmark();
      drawn = true;
    }
    into.append(wordmark);
    if (drawn) {
      const made = wordmark;
      // Loaded when the page has, as it is the page's last concern: where WebGL is missing, the static mark stays.
      import("@/lab/brand/audiojs/mark.js").then(({ mark }) => {
        mark(made, { favicon: false });
      });
    }
    return () => {
      wordmark?.remove();
    };
  }, []);
  return <span className={className} ref={host} />;
}
