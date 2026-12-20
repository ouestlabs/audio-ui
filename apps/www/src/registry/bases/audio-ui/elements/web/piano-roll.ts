import { dress, piece, wear } from "@/registry/bases/audio-ui/elements/dress";
import {
  pianoRollLayout,
  pianoRollParts,
} from "@/registry/bases/audio-ui/elements/piano-roll-parts";
import { cn } from "@/registry/lib/utils";
import { scaleMarks } from "@/registry/primitives/piano-roll/core";
import { parts } from "@/registry/primitives/piano-roll/web";

/** The lanes under the grid, in the order they are drawn: the roll's attribute of the same name shows each. */
const LEVELS = ["velocity", "chance"] as const;
type Level = (typeof LEVELS)[number];

/** An element of the layout, with its classes. */
function box(classes: string, slot?: string) {
  const element = document.createElement("div");
  element.setAttribute("class", classes);
  if (slot) {
    element.setAttribute("data-slot", slot);
  }
  return element;
}

/** A strip of the roll, with the classes given: `lead` in a column as wide as the keys, the lanes beside it. */
function strip(classes: string, lead: Node[], lanes: Node[]) {
  const made = box(cn(pianoRollLayout.strip, classes), "piano-roll-strip");
  const column = box(pianoRollLayout.lead);
  for (const node of lead) {
    column.appendChild(node);
  }
  const side = box(pianoRollLayout.side);
  for (const node of lanes) {
    side.appendChild(node);
  }
  made.appendChild(column);
  made.appendChild(side);
  return made;
}

/** Draws lines every `grid-step` units of the roll, firmer every `accent-step`, sized from the lane's own unit so they follow the zoom. */
function drawLines(lines: HTMLElement, roll: HTMLElement) {
  const layers = [
    {
      color: "var(--timeline-grid-accent-color)",
      step: Number(roll.getAttribute("accent-step")),
    },
    {
      color: "var(--timeline-grid-color)",
      step: Number(roll.getAttribute("grid-step")),
    },
  ].filter(({ step }) => step > 0);
  lines.style.backgroundImage = layers
    .map(
      ({ color }) =>
        `repeating-linear-gradient(to right, ${color} 0 1px, transparent 1px 100%)`
    )
    .join(", ");
  lines.style.backgroundSize = layers
    .map(({ step }) => `calc(var(--timeline-unit) * ${step}) 100%`)
    .join(", ");
}

/** The layer of a lane's lines, which a zoom stretches. */
function linesOf(roll: HTMLElement) {
  const lines = box(pianoRollLayout.lines);
  lines.setAttribute("aria-hidden", "true");
  lines.setAttribute("data-lane-stretch", "");
  drawLines(lines, roll);
  return lines;
}

/** The scale beside a lane: it labels more values as the lane grows taller, velocities from 1 to 127 or chances in percent. Returns it, and how to stop measuring it. */
function scaleOf(level: Level) {
  const scale = box(
    pianoRollParts["piano-roll-velocity-scale"],
    "piano-roll-velocity-scale"
  );
  scale.setAttribute("aria-hidden", "true");
  const draw = (height: number) => {
    scale.replaceChildren(
      ...scaleMarks(level, height).map((mark) => {
        const label = piece("span", "piano-roll-velocity-scale-mark");
        label.style.bottom = `${mark.at}%`;
        label.appendChild(document.createTextNode(mark.label));
        label.appendChild(piece("span", "piano-roll-velocity-scale-tick"));
        return label;
      })
    );
  };
  draw(0);
  // Measured on the next frame, outside the layout pass that resized it.
  let frame = 0;
  const observer = new ResizeObserver(([entry]) => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => draw(entry?.contentRect.height ?? 0));
  });
  observer.observe(scale);
  return {
    scale,
    stop: () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    },
  };
}

/** A lane's strip, the velocities' or the chances': its scale beside it, and the lane, which draws its own handle and a bar for each note. */
function laneStrip(roll: HTMLElement, level: Level) {
  const lane = piece(
    "audio-ui-piano-roll-velocity-lane",
    "piano-roll-velocity-lane",
    {
      "aria-label": level === "chance" ? "Chance" : "Velocity",
      level,
    }
  );
  lane.appendChild(linesOf(roll));
  lane.appendChild(
    piece("audio-ui-piano-roll-selection-span", "piano-roll-selection-span")
  );
  const { scale, stop } = scaleOf(level);
  return { stop, strip: strip("border-t", [scale], [lane]) };
}

/**
 * The keys' labels, as the React roll writes them: a key named in the roll's
 * `names` (JSON, by pitch) says its name; else only C names its row, and
 * folded, every row does.
 */
function labelKeys(keys: Element, names: Record<number, string>) {
  for (const key of keys.querySelectorAll("audio-ui-piano-key")) {
    const button = key.querySelector("button");
    if (!button || button.childElementCount > 0) {
      continue;
    }
    const pitch = Number(key.getAttribute("pitch"));
    const name = names[pitch];
    if (name === undefined) {
      const label = piece("audio-ui-piano-label", "piano-label");
      if (pitch % 12 === 0) {
        label.setAttribute("data-octave", "");
      }
      button.appendChild(label);
    } else {
      const span = document.createElement("span");
      span.setAttribute("class", "truncate");
      span.textContent = name;
      button.appendChild(span);
    }
  }
}

/**
 * The anatomy of the React roll, for a roll written with none: a strip with
 * the keys down its left edge and the grid beside them, with its lines, its
 * rows, its selection, its notes with an edge each and its marquee, and under
 * it the lanes `velocity` and `chance` ask for, stuck to the bottom, each with
 * its scale, drawn again as they change. `grid-step` and `accent-step` draw lines across the grid and the
 * lanes, again as they change, `size` sizes the rows. With `viewport`, it sits in an
 * `audio-ui-timeline` and scrolls in its viewport, which zooms it: its
 * children with `slot="top"` go in a strip over the grid, stuck to the top,
 * and those with `slot="grid"` on the grid. Returns how to stop.
 */
function compose(el: HTMLElement) {
  const size = el.getAttribute("size") ?? "default";
  const slotted = (name: string) => [
    ...el.querySelectorAll<HTMLElement>(`:scope > [slot="${name}"]`),
  ];
  const top = slotted("top");
  const onGrid = slotted("grid");
  const piano = document.createElement("audio-ui-piano");
  piano.setAttribute("layout", "even");
  piano.setAttribute("orientation", "vertical");
  const keys = piece("audio-ui-piano-roll-keys", "piano-roll-keys", {
    "aria-label": "Keys",
    "data-size": size,
  });
  keys.appendChild(piano);
  const names = JSON.parse(el.getAttribute("names") || "{}");
  const labelled = new MutationObserver(() => labelKeys(keys, names));
  labelled.observe(keys, { childList: true, subtree: true });
  const grid = piece("audio-ui-piano-roll-grid", "piano-roll-grid", {
    "aria-label": "Notes",
    "data-size": size,
  });
  const notes = piece("audio-ui-piano-roll-notes", "piano-roll-notes", {
    handles: "",
  });
  for (const part of [
    linesOf(el),
    piece("audio-ui-piano-roll-rows", "piano-roll-rows"),
    piece("audio-ui-piano-roll-selection-span", "piano-roll-selection-span"),
    notes,
    piece("audio-ui-piano-roll-marquee", "piano-roll-marquee"),
    ...onGrid,
  ]) {
    grid.appendChild(part);
  }
  const strips = [
    ...(top.length > 0 ? [strip(pianoRollLayout["strip-top"], [], top)] : []),
    strip("flex-1", [keys], [grid]),
  ];
  const wide = box(pianoRollLayout.wide);
  for (const each of strips) {
    wide.appendChild(each);
  }
  // The lanes follow the roll's `velocity` and `chance`, and the lines its `grid-step` and `accent-step`, as the React roll draws them again when its props change.
  const under = box(pianoRollLayout.lanes, "piano-roll-lanes");
  const lanes = new Map<Level, ReturnType<typeof laneStrip>>();
  const showLanes = () => {
    for (const level of LEVELS) {
      const lane = lanes.get(level);
      if (el.hasAttribute(level) && !lane) {
        lanes.set(level, laneStrip(el, level));
      } else if (!el.hasAttribute(level) && lane) {
        lane.stop();
        lane.strip.remove();
        lanes.delete(level);
      }
    }
    for (const level of LEVELS) {
      const lane = lanes.get(level);
      if (lane) {
        under.appendChild(lane.strip);
      }
    }
    if (lanes.size > 0) {
      wide.appendChild(under);
    } else {
      under.remove();
    }
  };
  showLanes();
  const asked = new MutationObserver(() => {
    showLanes();
    for (const lines of el.querySelectorAll<HTMLElement>(
      "[data-lane-stretch]"
    )) {
      drawLines(lines, el);
    }
  });
  asked.observe(el, {
    attributeFilter: [...LEVELS, "accent-step", "grid-step"],
  });
  // In a timeline, its viewport scrolls and zooms the roll; alone, a box of its own scrolls the rows, the lanes under them staying in view.
  const viewport = el.hasAttribute("viewport")
    ? piece("audio-ui-timeline-viewport", "piano-roll-viewport")
    : box("", "piano-roll-viewport");
  viewport.setAttribute("class", pianoRollLayout.viewport);
  viewport.appendChild(wide);
  el.appendChild(viewport);
  return () => {
    labelled.disconnect();
    asked.disconnect();
    for (const lane of lanes.values()) {
      lane.stop();
    }
  };
}

/**
 * The styled piano roll as custom elements: an `audio-ui-piano-roll`
 * written with no parts gets the React roll's, and every part, its own or
 * its author's, wears the React roll's classes.
 */
wear(parts.Root, (el) => {
  const stop = el.querySelector("audio-ui-piano-roll-grid")
    ? () => undefined
    : compose(el);
  const undress = dress(el, pianoRollParts);
  return () => {
    stop();
    undress();
  };
});
