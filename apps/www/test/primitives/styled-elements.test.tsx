import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render } from "@testing-library/react";
import type { ComponentType } from "react";
import { flushSync, mount, unmount } from "svelte";
import { createApp, defineComponent, h, nextTick } from "vue";
import { Envelope } from "@/registry/bases/audio-ui/elements/envelope";
import { envelopeParts } from "@/registry/bases/audio-ui/elements/envelope-parts";
import { Fader } from "@/registry/bases/audio-ui/elements/fader";
import { faderParts } from "@/registry/bases/audio-ui/elements/fader-parts";
import { Knob } from "@/registry/bases/audio-ui/elements/knob";
import { knobParts } from "@/registry/bases/audio-ui/elements/knob-parts";
import { Meter } from "@/registry/bases/audio-ui/elements/meter";
import { meterParts } from "@/registry/bases/audio-ui/elements/meter-parts";
import { Pad, PadItem } from "@/registry/bases/audio-ui/elements/pad";
import { padParts } from "@/registry/bases/audio-ui/elements/pad-parts";
import { Piano } from "@/registry/bases/audio-ui/elements/piano";
import { pianoParts } from "@/registry/bases/audio-ui/elements/piano-parts";
import { Sequencer } from "@/registry/bases/audio-ui/elements/sequencer";
import { sequencerParts } from "@/registry/bases/audio-ui/elements/sequencer-parts";
import EnvelopeSvelte from "@/registry/bases/audio-ui/elements/svelte/Envelope.svelte";
import FaderSvelte from "@/registry/bases/audio-ui/elements/svelte/Fader.svelte";
import KnobSvelte from "@/registry/bases/audio-ui/elements/svelte/Knob.svelte";
import MeterSvelte from "@/registry/bases/audio-ui/elements/svelte/Meter.svelte";
import PianoSvelte from "@/registry/bases/audio-ui/elements/svelte/Piano.svelte";
import SequencerSvelte from "@/registry/bases/audio-ui/elements/svelte/Sequencer.svelte";
import XYPadSvelte from "@/registry/bases/audio-ui/elements/svelte/XYPad.svelte";
import EnvelopeVue from "@/registry/bases/audio-ui/elements/vue/Envelope.vue";
import FaderVue from "@/registry/bases/audio-ui/elements/vue/Fader.vue";
import KnobVue from "@/registry/bases/audio-ui/elements/vue/Knob.vue";
import MeterVue from "@/registry/bases/audio-ui/elements/vue/Meter.vue";
import PadVue from "@/registry/bases/audio-ui/elements/vue/Pad.vue";
import PadItemVue from "@/registry/bases/audio-ui/elements/vue/PadItem.vue";
import PianoVue from "@/registry/bases/audio-ui/elements/vue/Piano.vue";
import SequencerVue from "@/registry/bases/audio-ui/elements/vue/Sequencer.vue";
import XYPadVue from "@/registry/bases/audio-ui/elements/vue/XYPad.vue";
import { XYPad } from "@/registry/bases/audio-ui/elements/xypad";
import { xypadParts } from "@/registry/bases/audio-ui/elements/xypad-parts";

// Run apart from the other primitives' tests (`test:primitives`): importing a styled web element dresses every element of its tag in the process.

import "@/registry/bases/audio-ui/elements/web/envelope";
import "@/registry/bases/audio-ui/elements/web/fader";
import "@/registry/bases/audio-ui/elements/web/knob";
import "@/registry/bases/audio-ui/elements/web/meter";
import "@/registry/bases/audio-ui/elements/web/pad";
import "@/registry/bases/audio-ui/elements/web/piano";
import "@/registry/bases/audio-ui/elements/web/sequencer";
import "@/registry/bases/audio-ui/elements/web/xypad";
import { partSelector } from "../../scripts/portable-css.ts";
import StyledPadSvelte from "./fixtures/styled-pad.svelte";

afterEach(cleanup);

/** The pads hold their items: each framework's grid with two of them. */
function PadGrid(props: Record<string, unknown>) {
  return (
    <Pad {...props}>
      <PadItem value="kick">Kick</PadItem>
      <PadItem value="snare">Snare</PadItem>
    </Pad>
  );
}

const PadGridVue = defineComponent(
  (_props, { attrs }) =>
    () =>
      h(PadVue, attrs, () => [
        h(PadItemVue, { value: "kick" }, () => "Kick"),
        h(PadItemVue, { value: "snare" }, () => "Snare"),
      ]),
  { inheritAttrs: false }
);

const ID = /[a-z0-9_-]*(?:«|_r_|:r|v-|svelte-)[^\s"]*/gi;

/** What assistive technology and the keyboard see: every element with a role, ARIA or a tab stop, and its attributes. */
function accessibility(container: Element) {
  return [...container.querySelectorAll("*")]
    .filter(
      (node) =>
        node.matches("input, output, [role], [tabindex]") ||
        [...node.attributes].some(({ name }) => name.startsWith("aria-"))
    )
    .filter((node) => !node.closest("[aria-hidden=true]"))
    .map((node) =>
      [
        node.tagName,
        ...[...node.attributes]
          .filter(
            ({ name }) =>
              name.startsWith("aria-") ||
              ["role", "tabindex", "type", "min", "max", "step"].includes(name)
          )
          .map(({ name, value }) => `${name}=${value.replace(ID, "id")}`)
          .sort(),
      ].join(" ")
    );
}

const rootAttributes = (container: Element, slot: string) => {
  const root = container.querySelector(`[data-slot=${slot}]`);
  return [
    "data-size",
    "data-marks",
    "data-readout",
    "data-orientation",
    "data-fill",
    "data-labels",
    "data-shaded",
  ].map((name) => `${name}=${root?.getAttribute(name)}`);
};

/** Each `data-slot` drawn, with every class any element of that part wears. */
function anatomy(container: Element) {
  const found: Record<string, string[]> = {};
  for (const node of container.querySelectorAll("[data-slot]")) {
    const slot = node.getAttribute("data-slot") ?? "";
    found[slot] = [
      ...new Set([...(found[slot] ?? []), ...node.classList]),
    ].sort();
  }
  return found;
}

/** A styled custom element, written with no parts: its attributes are the React element's props. */
async function inWeb(
  tag: string,
  attributes: Record<string, string | undefined>,
  html = ""
) {
  const container = document.body.appendChild(document.createElement("div"));
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== undefined) {
      element.setAttribute(name, value);
    }
  }
  element.innerHTML = html;
  container.appendChild(element);
  await new Promise((resolve) => setTimeout(resolve, 20));
  return { container, remove: () => container.remove() };
}

async function inVue(component: unknown, props: Record<string, unknown>) {
  const container = document.body.appendChild(document.createElement("div"));
  const app = createApp({ render: () => h(component as never, props) });
  app.mount(container);
  await nextTick();
  return {
    container,
    remove: () => {
      app.unmount();
      container.remove();
    },
  };
}

function inSvelte(component: unknown, props: Record<string, unknown>) {
  const container = document.body.appendChild(document.createElement("div"));
  const app = mount(component as never, { props, target: container });
  flushSync();
  return {
    container,
    remove: () => {
      unmount(app);
      container.remove();
    },
  };
}

const ELEMENTS = [
  {
    name: "knob",
    parts: knobParts,
    props: {
      "aria-label": "Level",
      defaultValue: 30,
      editableValue: true,
      formatValue: (value: number) => `${value} %`,
      marks: [0, { label: "50", value: 50 }, 100],
      size: "lg",
    },
    react: Knob,
    svelte: KnobSvelte,
    vue: KnobVue,
    web: {
      attributes: {
        "aria-label": "Level",
        editable: "",
        marks: '[0,{"label":"50","value":50},100]',
        size: "lg",
        value: "30",
      },
      tag: "audio-ui-knob",
    },
  },
  {
    name: "fader",
    parts: faderParts,
    props: {
      "aria-label": "Volume",
      defaultValue: -6,
      editableValue: true,
      formatValue: (value: number) => `${value} dB`,
      marks: [-60, { label: "0", value: 0 }, 6],
      max: 6,
      min: -60,
      size: "lg",
    },
    react: Fader,
    svelte: FaderSvelte,
    vue: FaderVue,
    web: {
      attributes: {
        "aria-label": "Volume",
        editable: "",
        marks: '[-60,{"label":"0","value":0},6]',
        max: "6",
        min: "-60",
        size: "lg",
        value: "-6",
      },
      tag: "audio-ui-fader",
    },
  },
  {
    name: "meter",
    parts: meterParts,
    props: {
      "aria-label": "Output",
      marks: [-12, 0],
      size: "lg",
      value: [-12, -6],
    },
    react: Meter,
    svelte: MeterSvelte,
    vue: MeterVue,
    web: {
      attributes: {
        "aria-label": "Output",
        marks: "[-12,0]",
        size: "lg",
        value: "[-12,-6]",
      },
      tag: "audio-ui-meter",
    },
  },
  {
    name: "xypad",
    parts: xypadParts,
    props: {
      "aria-label": "Position",
      defaultValue: { x: 30, y: 70 },
      fill: true,
      formatValue: ({ x, y }: { x: number; y: number }) => `${x} / ${y}`,
      size: "lg",
    },
    react: XYPad,
    svelte: XYPadSvelte,
    vue: XYPadVue,
    web: {
      attributes: {
        "aria-label": "Position",
        fill: "",
        size: "lg",
        value: '{"x":30,"y":70}',
      },
      tag: "audio-ui-xypad",
    },
  },
  {
    name: "envelope",
    parts: envelopeParts,
    props: {
      "aria-label": "Envelope",
      defaultValue: [
        { x: 0, y: 0 },
        { curve: 0.5, x: 0.3, y: 0.9 },
        { x: 1, y: 0 },
      ],
      size: "lg",
      xDomain: [0, 2000],
      xUnit: "ms",
    },
    react: Envelope,
    svelte: EnvelopeSvelte,
    vue: EnvelopeVue,
    web: {
      attributes: {
        "aria-label": "Envelope",
        size: "lg",
        value: '[{"x":0,"y":0},{"curve":0.5,"x":0.3,"y":0.9},{"x":1,"y":0}]',
        "x-domain": "[0,2000]",
        "x-unit": "ms",
      },
      tag: "audio-ui-envelope",
    },
  },
  {
    name: "pad",
    parts: padParts,
    props: { "aria-label": "Drum pads", columns: 2 },
    react: PadGrid,
    svelte: StyledPadSvelte,
    vue: PadGridVue,
    web: {
      attributes: { "aria-label": "Drum pads", columns: "2" },
      html: '<audio-ui-pad-item value="kick"><button>Kick</button></audio-ui-pad-item><audio-ui-pad-item value="snare"><button>Snare</button></audio-ui-pad-item>',
      tag: "audio-ui-pad",
    },
  },
  {
    name: "piano",
    parts: pianoParts,
    props: { "aria-label": "Piano", maxPitch: 64, minPitch: 60, size: "lg" },
    react: Piano,
    svelte: PianoSvelte,
    vue: PianoVue,
    web: {
      attributes: {
        "aria-label": "Piano",
        "max-pitch": "64",
        "min-pitch": "60",
        size: "lg",
      },
      tag: "audio-ui-piano",
    },
  },
  {
    name: "sequencer",
    parts: sequencerParts,
    props: {
      "aria-label": "Drums",
      defaultValue: [
        [true, false, false, false],
        [false, false, true, false],
      ],
      rowLabels: ["Kick", "Snare"],
      shadeByVelocity: true,
      showVelocity: true,
      size: "sm",
    },
    react: Sequencer,
    svelte: SequencerSvelte,
    vue: SequencerVue,
    web: {
      attributes: {
        "aria-label": "Drums",
        "row-labels": '["Kick","Snare"]',
        "shade-by-velocity": "",
        size: "sm",
        value: "[[true,false,false,false],[false,false,true,false]]",
        "velocity-bars": "",
      },
      tag: "audio-ui-sequencer",
    },
  },
];

describe.each(ELEMENTS)("the styled $name", (element) => {
  const reactTree = () => {
    const Component = element.react as ComponentType<Record<string, unknown>>;
    const { container } = render(<Component {...element.props} />);
    const tree = {
      accessibility: accessibility(container),
      anatomy: anatomy(container),
      root: rootAttributes(container, Object.keys(element.parts)[0] ?? ""),
    };
    cleanup();
    return tree;
  };

  test.each([
    ["Vue", () => inVue(element.vue, element.props)],
    ["Svelte", () => Promise.resolve(inSvelte(element.svelte, element.props))],
  ] as const)(
    "in %s says what the React one says, and draws every part the sheet styles",
    async (_framework, mounted) => {
      const expected = reactTree();
      expect(expected.accessibility.length).toBeGreaterThan(0);
      const { container, remove } = await mounted();
      expect(accessibility(container)).toEqual(expected.accessibility);
      expect(
        rootAttributes(container, Object.keys(element.parts)[0] ?? "")
      ).toEqual(expected.root);
      for (const part of Object.keys(element.parts)) {
        expect(
          container.querySelector(partSelector(part)) ? part : `${part} missing`
        ).toBe(part);
      }
      remove();
    }
  );

  test.each([
    ["Vue", () => inVue(element.vue, element.props)],
    ["Svelte", () => Promise.resolve(inSvelte(element.svelte, element.props))],
    ...(element.web
      ? ([
          [
            "a custom element",
            () =>
              inWeb(element.web.tag, element.web.attributes, element.web.html),
          ],
        ] as const)
      : []),
  ] as const)(
    "in %s wears the React one's classes on every part",
    async (_framework, mounted) => {
      const expected = reactTree().anatomy;
      const { container, remove } = await mounted();
      const drawn = anatomy(container);
      for (const [slot, classes] of Object.entries(expected)) {
        if (classes.length > 0) {
          expect([slot, drawn[slot]]).toEqual([slot, classes]);
        }
      }
      remove();
    }
  );
});
