import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { act, type ReactNode } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { createSSRApp, h, nextTick } from "vue";
import { renderToString as renderVue } from "vue/server-renderer";
import { Envelope } from "@/registry/primitives/envelope/react/index.tsx";
import { Envelope as VueEnvelope } from "@/registry/primitives/envelope/vue/index.ts";
import { Fader } from "@/registry/primitives/fader/react/index.tsx";
import { Fader as VueFader } from "@/registry/primitives/fader/vue/index.ts";
import { Knob } from "@/registry/primitives/knob/react/index.tsx";
import { Knob as VueKnob } from "@/registry/primitives/knob/vue/index.ts";
import { Meter } from "@/registry/primitives/meter/react/index.tsx";
import { Meter as VueMeter } from "@/registry/primitives/meter/vue/index.ts";
import { readNumber } from "@/registry/primitives/page-locale";
import { XYPad } from "@/registry/primitives/xypad/react/index.tsx";
import { XYPad as VueXYPad } from "@/registry/primitives/xypad/vue/index.ts";
import { onPageIn } from "./helpers.ts";

/**
 * A server and a browser write in the language of the machine they run on
 * when a number is given none. Here that language is one for the server and
 * another for the browser, as `machine` says, and the page's own is French.
 */

const { ListFormat, NumberFormat } = Intl;
let machine = "en-US";

/** `Format`, in the machine's language where it is given none. */
const spoken = <T extends typeof ListFormat | typeof NumberFormat>(Format: T) =>
  new Proxy(Format, {
    construct: (target, [locale, options]) =>
      Reflect.construct(target, [locale ?? machine, options]),
  });

beforeEach(() => {
  Object.assign(Intl, {
    ListFormat: spoken(ListFormat),
    NumberFormat: spoken(NumberFormat),
  });
});
afterEach(() => {
  Object.assign(Intl, { ListFormat, NumberFormat });
});

// Decimals no other test asks for: ui-sdk keeps a formatter for good, in the language it was made in.
const format = { maximumFractionDigits: 7, minimumFractionDigits: 1 };
const points = [
  { x: 0, y: 0 },
  { x: 0.25, y: 0.5 },
  { x: 1, y: 1 },
];
const pointIndices = points.map((_, index) => index);

const REACT: Record<string, () => ReactNode> = {
  envelope: () => (
    <Envelope.Root format={format} value={points}>
      {pointIndices.map((index) => (
        <Envelope.Point index={index} key={index} />
      ))}
    </Envelope.Root>
  ),
  fader: () => (
    <Fader.Root format={format} step={0.25} value={0.25}>
      <Fader.Thumb aria-label="Level" />
      <Fader.Value />
    </Fader.Root>
  ),
  knob: () => (
    <Knob.Root format={format} step={0.25} value={0.25}>
      <Knob.Thumb aria-label="Cutoff" />
      <Knob.Value />
    </Knob.Root>
  ),
  meter: () => (
    <Meter.Root format={format} value={[-0.25]}>
      <Meter.Channel index={0}>
        <Meter.Value />
      </Meter.Channel>
    </Meter.Root>
  ),
  xypad: () => (
    <XYPad.Root
      format={format}
      stepX={0.25}
      stepY={0.25}
      value={{ x: 0.25, y: 0.5 }}
    >
      <XYPad.Thumb aria-label="Cursor" />
      <XYPad.Value />
    </XYPad.Root>
  ),
};

const VUE: Record<string, () => ReturnType<typeof h>> = {
  envelope: () =>
    h(VueEnvelope.Root, { format, value: points }, () =>
      pointIndices.map((index) => h(VueEnvelope.Point, { index, key: index }))
    ),
  fader: () =>
    h(VueFader.Root, { format, step: 0.25, value: 0.25 }, () => [
      h(VueFader.Thumb, { "aria-label": "Level" }),
      h(VueFader.Value),
    ]),
  knob: () =>
    h(VueKnob.Root, { format, step: 0.25, value: 0.25 }, () => [
      h(VueKnob.Thumb, { "aria-label": "Cutoff" }),
      h(VueKnob.Value),
    ]),
  meter: () =>
    h(VueMeter.Root, { format, value: [-0.25] }, () =>
      h(VueMeter.Channel, { index: 0 }, () => h(VueMeter.Value))
    ),
  xypad: () =>
    h(
      VueXYPad.Root,
      { format, stepX: 0.25, stepY: 0.25, value: { x: 0.25, y: 0.5 } },
      () => [h(VueXYPad.Thumb, { "aria-label": "Cursor" }), h(VueXYPad.Value)]
    ),
};

/** A decimal as each language marks it, a quarter or a half (a meter rounds its level to one place). */
const ENGLISH = /0\.[2-5]/;
const FRENCH = /0,[2-5]/;

/** What a view shows and says of its values. */
const wordsOf = (container: HTMLElement) =>
  [
    container.textContent,
    ...[...container.querySelectorAll("[aria-valuetext]")].map((part) =>
      part.getAttribute("aria-valuetext")
    ),
  ].join(" ");

/** The language a view's decimals are marked in. */
function languageOf(container: HTMLElement) {
  const words = wordsOf(container);
  return [
    ...(ENGLISH.test(words) ? ["English"] : []),
    ...(FRENCH.test(words) ? ["French"] : []),
  ].join(" and ");
}

/** Puts what the server wrote on the page, then has `hydrate` take it over in a browser of another language: the language of each, and what the console was told. */
async function takeOver(
  html: string,
  hydrate: (container: HTMLElement) => Promise<() => void>
) {
  const container = document.body.appendChild(document.createElement("div"));
  container.innerHTML = html;
  const server = languageOf(container);
  const said = [spyOn(console, "error"), spyOn(console, "warn")];
  machine = "fr-FR";
  let browser = "";
  await onPageIn("fr", async () => {
    const leave = await hydrate(container);
    browser = languageOf(container);
    leave();
  });
  const complaints = said.flatMap(({ mock }) => mock.calls);
  for (const each of said) {
    each.mockRestore();
  }
  container.remove();
  return { browser, complaints, server };
}

const TAKEN_OVER = { browser: "French", complaints: [], server: "English" };

describe("a value a server writes, then the browser", () => {
  beforeEach(() => {
    machine = "de-DE";
  });

  for (const [name, view] of Object.entries(REACT)) {
    test(`the ${name} in React`, async () => {
      const taken = await takeOver(
        renderToString(view()),
        async (container) => {
          const root = await act(() => hydrateRoot(container, view()));
          return () => act(() => root.unmount());
        }
      );
      expect(taken).toEqual(TAKEN_OVER);
    });
  }

  for (const [name, view] of Object.entries(VUE)) {
    test(`the ${name} in Vue`, async () => {
      const html = await renderVue(createSSRApp({ render: view }));
      const taken = await takeOver(html, async (container) => {
        const app = createSSRApp({ render: view });
        app.mount(container);
        await nextTick();
        return () => app.unmount();
      });
      expect(taken).toEqual(TAKEN_OVER);
    });
  }
});

describe("a number a person types", () => {
  test("a lone mark before one or two digits is a decimal's, in every language", () => {
    for (const locale of ["en-US", "fr", "de"]) {
      expect(readNumber("2,5", locale)).toBe(2.5);
      expect(readNumber("2.5", locale)).toBe(2.5);
      expect(readNumber("-0,125", locale)).toBe(-0.125);
      expect(readNumber(" 12 ", locale)).toBe(12);
    }
  });

  test("before three digits it is what the language says", () => {
    expect(readNumber("1,200", "en-US")).toBe(1200);
    expect(readNumber("1.200", "en-US")).toBe(1.2);
    expect(readNumber("1.200", "de")).toBe(1200);
    expect(readNumber("1,200", "de")).toBe(1.2);
  });

  test("reads the format's own unit, and refuses what is no number", () => {
    const percent = { style: "percent" } as const;
    expect(readNumber("2,5 %", "en-US", percent)).toBe(0.025);
    expect(readNumber("2,5", "en-US", percent)).toBe(0.025);
    expect(readNumber("loud", "en-US")).toBeUndefined();
    expect(readNumber("", "en-US")).toBeUndefined();
  });
});
