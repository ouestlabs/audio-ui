import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import type { ComponentType } from "react";
import { ArrangementBench } from "@/lab/experiments/arrangement/arrangement.bench";
import { AudioEditorBench } from "@/lab/experiments/audio-editor/audio-editor.bench";
import { DrumMachineBench } from "@/lab/experiments/drum-machine/drum-machine.bench";
import { InstrumentBench } from "@/lab/experiments/instrument/instrument.bench";
import { PianoRollBench } from "@/lab/experiments/piano-roll/piano-roll.bench";
import type { BenchProps, Settings } from "@/lab/types";

/**
 * A component and its custom element are the same component: the same parts,
 * wearing the same classes. Each bench is drawn in React and as custom
 * elements, and what each part of the first wears must be what the same part
 * of the second wears. A change to one side alone fails here.
 */

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Anatomy = Map<string, Set<string>>;

/**
 * The primitives the studio's own look draws in Vue and on the web
 * (`src/lab/look/`), over the registry's cores, where React wears the
 * registry's styled elements: the two looks part ways until the registry has
 * styled Vue and web elements (#1036). Their parts, and what the transport
 * holds, are left out; everything else a bench draws is written once for both.
 */
const STUDIO_LOOK = [
  "envelope",
  "fader",
  "knob",
  "meter",
  "pad",
  "piano",
  "piano-roll",
  "sequencer",
  "timeline",
  "transport",
  "xypad",
];
const IN_TRANSPORT = '[data-slot="transport"] *';

const isStudioLook = (element: Element, slot: string) =>
  element.matches(IN_TRANSPORT) ||
  STUDIO_LOOK.some((name) => slot === name || slot.startsWith(`${name}-`));

/** Each `data-slot` of what a bench drew, with every class any element of that part wears. */
function anatomyOf(root: ParentNode): Anatomy {
  const found: Anatomy = new Map();
  for (const element of root.querySelectorAll("[data-slot]")) {
    const slot = element.getAttribute("data-slot") ?? "";
    if (isStudioLook(element, slot)) {
      continue;
    }
    const classes = found.get(slot) ?? new Set<string>();
    for (const name of element.classList) {
      classes.add(name);
    }
    found.set(slot, classes);
  }
  return found;
}

async function drawn(
  Bench: ComponentType<BenchProps>,
  web: boolean,
  vue = false
) {
  let settings: Settings = {};
  if (web) {
    settings = { web: true };
  } else if (vue) {
    settings = { vue: true };
  }
  const props = { onChange: () => true, settings };
  const view = render(<Bench {...props} />);
  await act(() => wait(web || vue ? 400 : 50));
  const main = view.container;
  const found = anatomyOf(main);
  cleanup();
  return found;
}

/** The slots both sides draw, and for each one what only one side wears. */
function differences(react: Anatomy, web: Anatomy) {
  const out: Record<string, { onlyReact: string[]; onlyWeb: string[] }> = {};
  for (const [slot, classes] of react) {
    const other = web.get(slot);
    // A menu's parts are known apart: one side may have written only some of the menus.
    if (!other || FROM_UI_SDK.has(slot)) {
      continue;
    }
    const onlyReact = [...classes].filter((name) => !other.has(name));
    const onlyWeb = [...other].filter((name) => !classes.has(name));
    if (onlyReact.length > 0 || onlyWeb.length > 0) {
      out[slot] = { onlyReact, onlyWeb };
    }
  }
  return out;
}

/**
 * The parts one side draws and the other does not, as they stand. A list may
 * only get shorter: a part that appears on both sides must come off it, and a
 * new difference fails. `number-input-hidden-input` is ui-sdk's own React
 * artifact.
 */
const KNOWN: Record<string, { onlyReact: string[]; onlyWeb: string[] }> = {
  Arrangement: { onlyReact: [], onlyWeb: [] },
  "Drum machine": { onlyReact: [], onlyWeb: [] },
  Instrument: { onlyReact: [], onlyWeb: [] },
  "Piano roll": { onlyReact: [], onlyWeb: [] },
  "Audio editor": { onlyReact: [], onlyWeb: [] },
};

// What ui-sdk draws on one side only: React mounts the scrub cursor while a number is scrubbed, and a menu's content while it is open; the custom element writes them in the markup. React's segmented control holds a native input, where the custom element's items take part in the form themselves.
const FROM_UI_SDK = new Set([
  "menu-checkbox-item",
  "menu-content",
  "menu-item-indicator",
  "menu-radio-group",
  "menu-radio-item",
  "number-input-hidden-input",
  "number-input-scrub-area-cursor",
  "segmented-control-input",
]);

const BENCHES: [string, ComponentType<BenchProps>][] = [
  ["Arrangement", ArrangementBench],
  ["Drum machine", DrumMachineBench],
  ["Piano roll", PianoRollBench],
  ["Audio editor", AudioEditorBench],
  ["Instrument", InstrumentBench],
];

afterEach(cleanup);

describe("a component and its custom element, the same", () => {
  it.each(BENCHES)(
    "%s: the parts both draw wear the same classes",
    async (_, Bench) => {
      const react = await drawn(Bench, false);
      const web = await drawn(Bench, true);
      expect(differences(react, web)).toStrictEqual({});
    }
  );

  it.each(BENCHES)(
    "%s: the parts only one side draws are the known ones",
    async (name, Bench) => {
      const react = await drawn(Bench, false);
      const web = await drawn(Bench, true);
      const only = (from: Anatomy, other: Anatomy) =>
        [...from.keys()]
          .filter((slot) => !(other.has(slot) || FROM_UI_SDK.has(slot)))
          .sort();
      expect({
        onlyReact: only(react, web),
        onlyWeb: only(web, react),
      }).toStrictEqual(KNOWN[name]);
    }
  );
});

describe("the arrangement in Vue and in React, the same", () => {
  it("the parts both draw wear the same classes, and none is drawn by one side only", async () => {
    const react = await drawn(ArrangementBench, false);
    const vue = await drawn(ArrangementBench, false, true);
    expect(differences(react, vue)).toStrictEqual({});
    const only = (from: Anatomy, other: Anatomy) =>
      [...from.keys()]
        .filter((slot) => !(other.has(slot) || FROM_UI_SDK.has(slot)))
        .sort();
    expect({
      onlyReact: only(react, vue),
      onlyVue: only(vue, react),
    }).toStrictEqual({ onlyReact: [], onlyVue: [] });
  });
});
