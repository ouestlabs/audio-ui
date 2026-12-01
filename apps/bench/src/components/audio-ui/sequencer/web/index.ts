import { createParts, wrappedButton, wrappedChild } from "@ui-sdk/web";
import { cn } from "@/lib/utils";
import { type SequencerState, sequencer, viewOf } from "../core";

/*
 * What the sequencer wears in this framework: the same classes as `react.tsx`
 * gives its parts. The page edits them here, in its own file.
 */
/**
 * How each part of the sequencer is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the sequencer's props: the React sequencer
 * applies these classes, and `registry:build` writes them as plain CSS on the
 * parts for every other framework. The root carries `data-size`, and
 * `data-labels` when its rows are named beside them, `data-shaded` when a
 * step plays fainter the softer it plays; a step on the beat carries
 * `data-beat`.
 */
export const sequencerParts = Object.freeze({
  // Labelled rows share one label column, as wide as the longest label.
  sequencer:
    "[--sequencer-off:var(--muted)] flex w-full min-w-0 select-none flex-col gap-1.5 data-disabled:opacity-50 data-labels:grid data-labels:grid-cols-[auto_minmax(0,1fr)] data-labels:gap-x-2 data-labels:gap-y-1.5",
  "sequencer-row":
    "flex items-center in-data-labels:col-span-2 in-data-labels:grid in-data-labels:grid-cols-subgrid",
  "sequencer-row-label": "max-w-24 truncate text-muted-foreground text-xs",
  "sequencer-steps": "flex min-w-0 flex-1 flex-col gap-1",
  "sequencer-cells": "grid auto-cols-fr grid-flow-col gap-1",
  "sequencer-cell":
    "data-selected:ring-2 data-selected:ring-ring/60 data-selected:not-aria-pressed:bg-ring/20 rounded-[min(var(--radius-sm),6px)] border bg-muted/60 transition-[background-color,box-shadow,transform] duration-100 ease-out hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95 aria-pressed:border-primary aria-pressed:bg-primary data-current:ring-2 data-current:ring-foreground/40 data-disabled:pointer-events-none motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:border-ring flex h-9 min-w-0 cursor-pointer touch-none items-center justify-center font-medium text-[9px] tabular-nums outline-none aria-pressed:text-primary-foreground in-data-[size=sm]:h-6 in-data-shaded:aria-pressed:opacity-(--sequencer-cell-level)",
  "sequencer-cell[data-beat]": "not-aria-pressed:bg-muted",
  "sequencer-velocity":
    "overflow-hidden rounded-[min(var(--radius-sm),6px)] bg-muted/40 focus-within:ring-3 focus-within:ring-ring/50 data-disabled:pointer-events-none group/sequencer-velocity relative h-8 min-w-0 cursor-ns-resize touch-none outline-none in-data-[size=sm]:h-3",
  "sequencer-velocity-fill":
    "bg-primary/30 transition-[background-color] duration-100 ease-out motion-reduce:transition-none group-data-on/sequencer-velocity:bg-primary absolute inset-x-0 bottom-0 h-[calc(var(--sequencer-velocity)*100%)]",
});

/** The classes a part of the sequencer wears, by its `data-slot`. */
const classOf = (slot: keyof typeof sequencerParts) => sequencerParts[slot];

const ROW = "audio-ui-sequencer-row";
const CELL = "audio-ui-sequencer-cell";
const VELOCITY = "audio-ui-sequencer-velocity";
const INPUT = "audio-ui-sequencer-velocity-input";

/** Makes, or takes away, the children of `parent` named `tag` so there are `count`, one for each index, made by `make`. */
function syncChildren(
  parent: Element,
  tag: string,
  count: number,
  make: (index: number) => Element
) {
  const present = [...parent.children].filter(
    (child) => child.localName === tag && child.hasAttribute("data-generated")
  );
  for (let index = present.length; index < count; index += 1) {
    const element = make(index);
    element.setAttribute("data-generated", "");
    parent.appendChild(element);
  }
  for (let index = present.length - 1; index >= count; index -= 1) {
    present[index]?.remove();
  }
}

/** The child of `parent` that holds `slot`, made when it is not there: a plain element the sequencer draws, as the React one does. */
function slotted(parent: Element, slot: string, before?: Element | null) {
  let found = [...parent.children].find(
    (child) => child.getAttribute("data-slot") === slot
  );
  if (!found) {
    found = document.createElement("div");
    found.setAttribute("data-slot", slot);
    found.setAttribute("class", classOf(slot as keyof typeof sequencerParts));
    parent.insertBefore(found, before ?? null);
  }
  return found;
}

/** The names of the rows, from the `row-labels` attribute: a JSON list of text. */
function labelsOf(el: HTMLElement): string[] | undefined {
  const text = el.getAttribute("row-labels");
  return text ? (JSON.parse(text) as string[]) : undefined;
}

/** A cell: the wrapper, and the button inside it that is the step. */
/** Steps between the firmer cells, a beat in sixteenths: the React sequencer's `beatEvery`. */
const BEAT_EVERY = 4;

function makeCell(row: number, step: number, name?: string) {
  const element = document.createElement(CELL);
  element.setAttribute("cell", `${row}:${step}`);
  element.setAttribute("row", String(row));
  element.setAttribute("step", String(step));
  const button = document.createElement("button");
  button.setAttribute(
    "aria-label",
    `${name ?? `Row ${row + 1}`}, step ${step + 1}`
  );
  button.setAttribute("data-slot", "sequencer-cell");
  const beat = step % BEAT_EVERY === 0;
  if (beat) {
    button.setAttribute("data-beat", "");
  }
  button.setAttribute(
    "class",
    cn(classOf("sequencer-cell"), beat && classOf("sequencer-cell[data-beat]"))
  );
  element.appendChild(button);
  return element;
}

/** A velocity bar, and the native range input inside it that takes the keys. */
function makeVelocity(row: number, step: number) {
  const element = document.createElement(VELOCITY);
  element.setAttribute("data-slot", "sequencer-velocity");
  element.setAttribute("class", classOf("sequencer-velocity"));
  const fill = document.createElement("span");
  fill.setAttribute("data-slot", "sequencer-velocity-fill");
  fill.setAttribute("class", classOf("sequencer-velocity-fill"));
  element.appendChild(fill);
  element.setAttribute("cell", `${row}:${step}`);
  element.setAttribute("row", String(row));
  element.setAttribute("step", String(step));
  const part = document.createElement(INPUT);
  part.setAttribute("cell", `${row}:${step}`);
  part.setAttribute("row", String(row));
  part.setAttribute("step", String(step));
  const input = document.createElement("input");
  input.setAttribute("aria-label", `Step ${step + 1}`);
  for (const type of ["input", "change"]) {
    input.addEventListener(type, (event) => event.stopPropagation());
  }
  part.appendChild(input);
  element.appendChild(part);
  return element;
}

// A row and a velocity bar are made with the `data-slot` they get: `data-slot`
// is a prop of every part (`nameSlots`), so the element observes it, and the
// kernel writing it first re-renders every part from inside the last: a
// 16-step pattern's bars would run past the call stack.

/**
 * What React renders as children, the sequencer draws here: a row for each
 * row of the pattern, a cell for each step, and under the cells a velocity bar
 * for each step when the sequencer has the `velocity-bars` attribute. The
 * sequencer connects before its parts are parsed, so it draws again once they
 * bind.
 */
function draw(
  el: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  }
) {
  const size = el.getAttribute("size") ?? "default";
  el.setAttribute("data-size", size);
  el.setAttribute("class", cn(classOf("sequencer"), el.getAttribute("class")));
  const paint = () => {
    const { rows, steps } = viewOf(instance.get() as SequencerState);
    const bars = el.hasAttribute("velocity-bars");
    syncChildren(el, ROW, rows, (row) => {
      const element = document.createElement(ROW);
      element.setAttribute("data-slot", "sequencer-row");
      element.setAttribute("class", classOf("sequencer-row"));
      element.setAttribute("index", String(row));
      element.setAttribute("aria-label", `Row ${row + 1}`);
      return element;
    });
    const labels = labelsOf(el);
    el.toggleAttribute("data-labels", Boolean(labels));
    for (const row of el.querySelectorAll(ROW)) {
      const index = Number(row.getAttribute("index"));
      const name = labels?.[index];
      if (name !== undefined) {
        row.setAttribute("aria-label", name);
        const label = slotted(
          row,
          "sequencer-row-label",
          row.firstElementChild
        );
        label.setAttribute("aria-hidden", "true");
        label.textContent = name;
      }
      const lane = slotted(row, "sequencer-steps");
      const cells = slotted(lane, "sequencer-cells");
      syncChildren(cells, CELL, steps, (step) => makeCell(index, step, name));
      syncChildren(lane, VELOCITY, bars ? steps : 0, (step) =>
        makeVelocity(index, step)
      );
    }
  };
  paint();
  queueMicrotask(paint);
  return instance.subscribe(paint);
}

const jsonAttribute = (value: string | null) =>
  value ? JSON.parse(value) : undefined;

/**
 * The whole web adapter of the sequencer: a tag for each part. The rows, the
 * cells and the velocity bars are made by the sequencer, one for each step of
 * its pattern. A cell's own element is a wrapper, and the button inside it is
 * the step.
 */
export const parts = createParts(sequencer, {
  cell: {
    display: "contents",
    tag: CELL,
    target: wrappedButton,
  },
  root: {
    display: "block",
    events: {
      onValueChange: "input",
      onValueCommit: "change",
      onVelocityChange: "velocitychange",
      onVelocityCommitted: "velocitycommit",
    },
    kinds: {
      defaultValue: jsonAttribute,
      defaultVelocities: jsonAttribute,
      value: jsonAttribute,
      velocities: jsonAttribute,
    },
    // A live step is set as a property: it is a source, not an attribute.
    properties: ["source"],
    render: draw,
    tag: "audio-ui-sequencer",
  },
  row: { display: "block", tag: ROW },
  velocity: { display: "block", tag: VELOCITY },
  "velocity-input": {
    display: "contents",
    tag: INPUT,
    target: wrappedChild("input"),
  },
});
