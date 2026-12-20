import { type EnvelopeState, viewOf } from "@/primitives/envelope";
import { dress, piece, wear } from "@/registry/bases/audio-ui/elements/dress";
import {
  envelopeParts,
  envelopeSizes,
} from "@/registry/bases/audio-ui/elements/envelope-parts";
import { parts } from "@/registry/primitives/envelope/web";

/**
 * The styled envelope as a custom element: an `audio-ui-envelope` sits in the
 * React envelope's frame, made around it, which takes its classes and the
 * grid of its `snap`, and gets the graph with its fill and its line, a label
 * on each point and on each segment's handle, and every part its classes. Its
 * attributes are the React envelope's props: `size`, `curves="false"` for no
 * handle on the segments, `grid="none"` for a frame with no grid, `x-domain` and `y-domain` (JSON: `[min, max]`), `x-unit` and
 * `y-unit`. As properties, `formatValue(point, index)` and
 * `getPointLabel(index)` name a point as the React props do.
 */

const INSET = "0.875rem";
const DEFAULT_GRID_STEP = 0.25;
/** Above this level a point's label sits under it, not over it. */
const LABEL_FLIP_ABOVE = 0.8;

/** What the envelope takes as properties, as the React envelope takes them as props. */
type StyledEnvelope = HTMLElement & {
  formatValue?: (point: { x: number; y: number }, index: number) => string;
  getPointLabel?: (index: number) => string;
};

/**
 * The frame around the envelope, made the first time with the classes the
 * envelope was given: the envelope moves into it, and keeps its state.
 */
function frameOf(el: HTMLElement) {
  const parent = el.parentElement;
  if (parent?.getAttribute("data-slot") === "envelope-frame") {
    return parent;
  }
  const box = piece("div", "envelope-frame", { "data-generated": "" });
  const given = el.getAttribute("class");
  if (given) {
    box.setAttribute("class", given);
    el.removeAttribute("class");
  }
  el.parentNode?.insertBefore(box, el);
  box.appendChild(el);
  return box;
}

/** A line every step of `snap` across and down, as the React envelope lays its grid, or none. */
function lineGrid(frame: HTMLElement, el: HTMLElement) {
  if (el.getAttribute("grid") === "none") {
    frame.style.backgroundImage = "";
    return;
  }
  const snap = JSON.parse(el.getAttribute("snap") ?? "null") as
    | number
    | { x?: number; y?: number }
    | null;
  const [x, y] =
    typeof snap === "object" && snap !== null ? [snap.x, snap.y] : [snap, snap];
  const share = (step: number | null | undefined) =>
    `calc((100% - 2 * ${INSET}) * ${step && step > 0 ? step : DEFAULT_GRID_STEP})`;
  frame.style.backgroundImage =
    "linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)";
  frame.style.backgroundPosition = `${INSET} 0, 0 ${INSET}`;
  frame.style.backgroundSize = `${share(x)} 100%, 100% ${share(y)}`;
}

/** A share of the axis as a value in the axis's own units, to three significant digits. */
function describeAxis(share: number, domain?: [number, number], unit = "") {
  const [min, max] = domain ?? [0, 100];
  const value = Number((min + share * (max - min)).toPrecision(3));
  const text = domain ? String(value) : `${Math.round(share * 100)}`;
  const suffix = domain ? unit : "%";
  return suffix === "%" ? `${text}%` : `${text} ${suffix}`.trim();
}

/** What a point reads as: `formatValue`, else its values on the axes the envelope was given. */
function describer(el: StyledEnvelope) {
  const domain = (name: string) =>
    el.hasAttribute(name)
      ? (JSON.parse(el.getAttribute(name) ?? "null") as [number, number])
      : undefined;
  const xDomain = domain("x-domain");
  const yDomain = domain("y-domain");
  const xUnit = el.getAttribute("x-unit") ?? undefined;
  const yUnit = el.getAttribute("y-unit") ?? undefined;
  return (point: { x: number; y: number }, index: number) =>
    el.formatValue?.(point, index) ??
    `${describeAxis(point.x, xDomain, xUnit)} · ${describeAxis(point.y, yDomain, yUnit)}`;
}

/** A segment's bend as a signed percentage: positive holds the start of the segment, negative the end. */
const describeCurve = (curve = 0) =>
  `Curve ${curve > 0 ? "+" : ""}${Math.round(curve * 100)}%`;

/** The label a point or a handle holds, made the first time, with its text. */
function label(part: Element, slot: string, text: string) {
  let span = part.querySelector(`:scope > [data-slot="${slot}"]`);
  if (!span) {
    span = piece("span", slot, { "aria-hidden": "true" });
    part.appendChild(span);
  }
  if (span.textContent !== text) {
    span.textContent = text;
  }
  return span;
}

/** The graph with its fill and its line, for an envelope written with none. */
function compose(el: HTMLElement) {
  if (el.querySelector("audio-ui-envelope-graph")) {
    return;
  }
  const graph = piece("audio-ui-envelope-graph", "envelope-graph");
  graph.appendChild(piece("audio-ui-envelope-fill", "envelope-fill"));
  graph.appendChild(piece("audio-ui-envelope-line", "envelope-line"));
  el.insertBefore(graph, el.firstChild);
}

wear(parts.Root, (el, instance) => {
  const box = frameOf(el);
  box.setAttribute("data-size", el.getAttribute("size") ?? "default");
  lineGrid(box, el);
  el.setAttribute("role", "group");
  compose(el);
  const styled = el as StyledEnvelope;
  // The headless envelope makes a point for each point and a handle for each segment: each gets its label and its name.
  const paint = () => {
    const { value } = viewOf(instance.get() as EnvelopeState);
    const describe = describer(styled);
    const points = el.querySelectorAll<HTMLElement>(
      ":scope > audio-ui-envelope-point"
    );
    for (const [index, point] of points.entries()) {
      const at = value[index];
      if (!at) {
        continue;
      }
      Object.assign(point, { getAriaValueText: describe });
      const name =
        styled.getPointLabel?.(index) ??
        `Point ${index + 1} of ${value.length}`;
      if (point.getAttribute("aria-label") !== name) {
        point.setAttribute("aria-label", name);
      }
      label(point, "envelope-point-value", describe(at, index)).toggleAttribute(
        "data-below",
        at.y > LABEL_FLIP_ABOVE
      );
    }
    for (const [index, segment] of el
      .querySelectorAll(":scope > audio-ui-envelope-segment")
      .entries()) {
      label(
        segment,
        "envelope-segment-value",
        describeCurve(value[index]?.curve)
      );
    }
  };
  paint();
  queueMicrotask(paint);
  const unsubscribe = instance.subscribe(paint);
  const undress = dress(box, envelopeParts, envelopeSizes);
  return () => {
    unsubscribe();
    undress();
    // The envelope taken out of its frame takes the frame with it.
    if (el.parentElement !== box && box.hasAttribute("data-generated")) {
      box.remove();
    }
  };
});
