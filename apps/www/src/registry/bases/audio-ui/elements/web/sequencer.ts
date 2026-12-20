import { type SequencerState, viewOf } from "@/primitives/sequencer";
import { sequencerParts } from "@/registry/bases/audio-ui/elements/sequencer-parts";
import {
  dress,
  piece,
  wear,
} from "@/registry/bases/audio-ui/elements/web/dress";
import { parts } from "@/registry/primitives/sequencer/web";

/**
 * The styled sequencer as a custom element: the rows, the cells and the
 * velocity bars the `audio-ui-sequencer` draws are laid out as the React
 * sequencer lays them, each row with its name and its steps, the cells and
 * the bars under them in a box each, and every part wears its classes. Its
 * attributes are the React sequencer's props: `size` (`default` or `sm`),
 * `row-labels` (JSON: a name for each row), `beat-every` (4 by default),
 * `shade-by-velocity`, and the headless `velocity-bars` and `velocity-row`.
 */

const ROW = "audio-ui-sequencer-row";
const CELL = "audio-ui-sequencer-cell";
const VELOCITY = "audio-ui-sequencer-velocity";

/** The attributes the sequencer is laid out from, besides its state. */
const LAID_OUT_FROM = [
  "beat-every",
  "row-labels",
  "shade-by-velocity",
  "size",
  "velocity-bars",
  "velocity-row",
];

/** Writes an attribute only when it changes, so a pattern drawn again restyles nothing. */
function write(
  element: Element | null | undefined,
  name: string,
  value: string
) {
  if (element && element.getAttribute(name) !== value) {
    element.setAttribute(name, value);
  }
}

/** The child of `parent` that `selector` finds, made by `make` before `before` when it is not there. */
function childOf(
  parent: Element,
  selector: string,
  make: () => Element,
  before: Element | null = null
) {
  const found = parent.querySelector(`:scope > ${selector}`);
  if (found) {
    return found;
  }
  const made = make();
  parent.insertBefore(made, before);
  return made;
}

/** Moves into `box` the parts named `tag` the headless sequencer made in the row itself. */
function gather(row: Element, box: Element, tag: string) {
  for (const part of row.querySelectorAll(`:scope > ${tag}[data-generated]`)) {
    box.appendChild(part);
  }
}

/** What every row is drawn from: its names, its beats, its shading. */
interface Layout {
  beatEvery: number;
  labels: readonly string[] | undefined;
  shaded: boolean;
  velocities: readonly (readonly number[] | undefined)[];
}

/** One row as the React sequencer draws it: its name, then its steps, the cells and the bars under them in a box each. */
function layOut(
  row: Element,
  { beatEvery, labels, shaded, velocities }: Layout
) {
  const index = Number(row.getAttribute("index"));
  const name = labels?.[index] ?? `Row ${index + 1}`;
  write(row, "aria-label", name);
  const label = row.querySelector(':scope > [data-slot="sequencer-row-label"]');
  if (labels) {
    const text =
      label ??
      row.insertBefore(
        piece("span", "sequencer-row-label", { "aria-hidden": "true" }),
        row.firstChild
      );
    if (text.textContent !== name) {
      text.textContent = name;
    }
  } else {
    label?.remove();
  }
  const steps = childOf(row, '[data-slot="sequencer-steps"]', () =>
    piece("div", "sequencer-steps")
  );
  const cells = childOf(steps, "[data-cells]", () =>
    piece("div", "sequencer-cells", { "data-cells": "" })
  );
  gather(row, cells, CELL);
  for (const cell of cells.querySelectorAll(CELL)) {
    const step = Number(cell.getAttribute("step"));
    const button = cell.firstElementChild as HTMLElement | null;
    if (!button) {
      continue;
    }
    write(button, "aria-label", `${name}, step ${step + 1}`);
    button.toggleAttribute("data-beat", step % beatEvery === 0);
    const level = shaded
      ? String(0.35 + 0.65 * (velocities[index]?.[step] ?? 1))
      : "";
    if (button.style.getPropertyValue("--sequencer-cell-level") !== level) {
      button.style.setProperty("--sequencer-cell-level", level);
    }
  }
  const bars = childOf(steps, "[data-velocities]", () =>
    piece("div", "sequencer-cells", { "data-velocities": "" })
  );
  gather(row, bars, VELOCITY);
  if (bars.childElementCount === 0) {
    bars.remove();
    return;
  }
  for (const bar of bars.querySelectorAll(VELOCITY)) {
    const step = Number(bar.getAttribute("step"));
    write(
      bar.querySelector("input"),
      "aria-label",
      `${name}, step ${step + 1} velocity`
    );
    childOf(
      bar,
      '[data-slot="sequencer-velocity-fill"]',
      () => piece("span", "sequencer-velocity-fill"),
      bar.firstChild as Element | null
    );
  }
}

wear(parts.Root, (el, instance) => {
  const paint = () => {
    const { velocities } = viewOf(instance.get() as SequencerState);
    const labels = el.hasAttribute("row-labels")
      ? (JSON.parse(el.getAttribute("row-labels") ?? "[]") as string[])
      : undefined;
    const shaded = el.hasAttribute("shade-by-velocity");
    el.setAttribute("data-size", el.getAttribute("size") ?? "default");
    el.toggleAttribute("data-labels", Boolean(labels));
    el.toggleAttribute("data-shaded", shaded);
    const layout: Layout = {
      beatEvery: Number(el.getAttribute("beat-every") ?? 4),
      labels,
      shaded,
      velocities,
    };
    for (const row of el.querySelectorAll(`:scope > ${ROW}`)) {
      layOut(row, layout);
    }
  };
  paint();
  const attributes = new MutationObserver(paint);
  attributes.observe(el, { attributeFilter: LAID_OUT_FROM });
  const unsubscribe = instance.subscribe(paint);
  const undress = dress(el, sequencerParts);
  return () => {
    attributes.disconnect();
    unsubscribe();
    undress();
  };
});
