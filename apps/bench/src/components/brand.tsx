import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

const SVG = "http://www.w3.org/2000/svg";

/** The two lobes of the static mark, which stays where WebGL is missing. */
const LOBES = [
  "M0 50.4159C5.08842 50.4159 8.70378 49.9251 17.0681 24.9808C27.8621 -7.20948 35.9058 -10.5986 47.7771 50.4159H0Z",
  "M95.5543 50.416C90.4658 50.416 86.8505 50.9067 78.4862 75.8511C67.6922 108.041 59.6484 111.43 47.7771 50.416H95.5543Z",
];

/**
 * The wordmark, with audio.js's mark as its pictogram, drawn live by their
 * module: it copies the pointer's sideways moves while the wordmark is
 * hovered, and turns under a drag, as on their site, where the whole wordmark
 * is its handle. Their module wants a plain element holding a `.logo` with the
 * static `svg` and a hidden `canvas`, and removes the `svg` once it has drawn,
 * so the wordmark is made by hand, once, and moved in and out of the page:
 * React never owns what it takes apart.
 */
let wordmark: HTMLAnchorElement | undefined;

function makeWordmark() {
  const link = document.createElement("a");
  link.href = "/";
  link.draggable = false;
  link.setAttribute("aria-label", "audio/ui bench, home");
  link.className =
    "inline-flex select-none items-center font-[650] font-wordmark text-foreground text-xl leading-none no-underline";
  const logo = document.createElement("span");
  logo.className = "logo relative me-2 aspect-[96/101] w-[.92em] flex-none";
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
  word.setAttribute("aria-hidden", "true");
  word.className = "tracking-[-0.05em]";
  const slash = document.createElement("span");
  slash.className = "font-normal tracking-[-0.02em]";
  slash.textContent = "/ui";
  word.append("audio", slash);
  const tag = document.createElement("span");
  tag.setAttribute("aria-hidden", "true");
  tag.className =
    "ms-3 rounded-md border px-1.5 py-0.5 font-medium font-sans text-muted-foreground text-xs tracking-normal";
  tag.textContent = "bench";
  link.append(logo, word, tag);
  return link;
}

/** The audio/ui wordmark with audio.js's animated mark, and the bench's name: a link to the first experiment. */
export function Brand() {
  const host = useRef<HTMLSpanElement>(null);
  const navigate = useNavigate();
  useEffect(() => {
    const into = host.current;
    if (!into) {
      return;
    }
    let first = false;
    if (!wordmark) {
      wordmark = makeWordmark();
      first = true;
    }
    const link = wordmark;
    into.append(link);
    // A click goes through the router, not a page load, unless a key asks for another tab.
    const open = (event: MouseEvent) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      navigate({ to: "/" });
    };
    link.addEventListener("click", open);
    if (first) {
      // Loaded after the page: where WebGL is missing, the static mark stays.
      import("@/lab/brand/audiojs/mark.js").then(({ mark }) => {
        mark(link, { favicon: false });
      });
    }
    return () => {
      link.removeEventListener("click", open);
      link.remove();
    };
  }, [navigate]);
  return <span className="flex px-3" ref={host} />;
}
