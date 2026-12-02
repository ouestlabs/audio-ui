import { createParts } from "@ui-sdk/web";
import { cn } from "@/lib/utils";
import { mark } from "../core";

/** How each part of the mark is drawn: the same classes as `react` and `vue`. */
export const markParts = Object.freeze({
  mark: "relative inline-flex aspect-[96/101] w-[.92em] flex-none select-none",
  "mark-still": "block size-full overflow-visible data-[hidden]:hidden",
});

/** The two lobes of the still mark. */
const LOBES = [
  "M0 50.4159C5.08842 50.4159 8.70378 49.9251 17.0681 24.9808C27.8621 -7.20948 35.9058 -10.5986 47.7771 50.4159H0Z",
  "M95.5543 50.416C90.4658 50.416 86.8505 50.9067 78.4862 75.8511C67.6922 108.041 59.6484 111.43 47.7771 50.416H95.5543Z",
];

const SVG = "http://www.w3.org/2000/svg";

/** The still mark and the canvas the live one is drawn on, for a mark written with none. */
function compose(el: HTMLElement) {
  el.setAttribute("class", cn(markParts.mark, el.getAttribute("class")));
  if (el.querySelector("audio-ui-mark-still")) {
    return;
  }
  const still = document.createElement("audio-ui-mark-still");
  still.setAttribute("class", markParts["mark-still"]);
  still.setAttribute("data-slot", "mark-still");
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 96 101");
  svg.setAttribute("fill", "currentColor");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "4.5");
  svg.setAttribute("class", "block size-full overflow-visible");
  for (const d of LOBES) {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", d);
    svg.append(path);
  }
  still.append(svg);
  const canvas = document.createElement("audio-ui-mark-canvas");
  canvas.setAttribute("data-slot", "mark-canvas");
  const surface = document.createElement("canvas");
  surface.style.cssText = "width:100%;height:100%;display:block";
  canvas.append(surface);
  el.append(still, canvas);
}

const jsonAttribute = (value: string | null) => {
  try {
    return value ? JSON.parse(value) : undefined;
  } catch {
    // Not JSON: the look stays unset.
  }
};

/** The whole web adapter of the mark: a tag for each part, and how attributes read. */
export const parts = createParts(mark, {
  canvas: {
    display: "block",
    tag: "audio-ui-mark-canvas",
    target: (el) => el.querySelector("canvas"),
  },
  root: {
    display: "block",
    kinds: { look: jsonAttribute },
    render: (el) => compose(el),
    tag: "audio-ui-mark",
  },
  still: { display: "block", tag: "audio-ui-mark-still" },
});
