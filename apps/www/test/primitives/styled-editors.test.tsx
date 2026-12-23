import { afterEach, describe, expect, mock, test } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { type Component, flushSync, mount, unmount } from "svelte";
import { createApp, h, nextTick, type VNodeChild } from "vue";

// Run apart from the other primitives' tests (`test:primitives`): importing a styled web element dresses every element of its tag in the process.

// happy-dom counts a built-in element (button, svg) as not `:defined`, so ui-sdk's web parts wait for its definition, which happy-dom refuses: a browser never asks.
const { whenDefined } = customElements;
customElements.whenDefined = function whenBuiltIn(name: string) {
  return name.includes("-")
    ? whenDefined.call(this, name)
    : Promise.resolve(HTMLElement as CustomElementConstructor);
};

// The menus draw their icons through the registry, which a test has no bundler for.
mock.module("@/components/icon-placeholder", () => ({
  IconPlaceholder: () => null,
}));

const Roll = await import("@/registry/bases/audio-ui/elements/piano-roll");
const {
  Timeline,
  TimelineLane,
  TimelinePlayhead,
  TimelineRuler,
  TimelineViewport,
} = await import("@/registry/bases/audio-ui/elements/timeline");
const { Transport } = await import(
  "@/registry/bases/audio-ui/elements/transport"
);
const { PianoRoll: PianoRollVue } = await import(
  "@/registry/bases/audio-ui/elements/vue/piano-roll"
);
const { Timeline: TimelineVue } = await import(
  "@/registry/bases/audio-ui/elements/vue/timeline"
);
const { Transport: TransportVue } = await import(
  "@/registry/bases/audio-ui/elements/vue/transport"
);
const { default: TransportSvelte } = await import(
  "@/registry/bases/audio-ui/elements/svelte/Transport.svelte"
);
const { default: PianoRollSvelte } = await import(
  "./fixtures/styled-piano-roll.svelte"
);
const { default: PlotSvelte } = await import("./fixtures/styled-plot.svelte");
const { default: TimelineSvelte } = await import(
  "./fixtures/styled-timeline.svelte"
);
const { default: BarSvelte } = await import(
  "./fixtures/styled-transport.svelte"
);
const { default: WaveformSvelte } = await import(
  "./fixtures/styled-waveform.svelte"
);
await import("@/registry/bases/audio-ui/elements/web/piano-roll");
await import("@/registry/bases/audio-ui/elements/web/piano");
await import("@/registry/bases/audio-ui/elements/web/timeline");
await import("@/registry/bases/audio-ui/elements/web/transport");
await import("@/registry/bases/audio-ui/elements/web/waveform");

afterEach(cleanup);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Each `data-slot` drawn, with every class its elements wear. */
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

/** The parts the React element draws, with what the other side wears on each, and the parts it does not draw. */
function compared(
  react: Record<string, string[]>,
  other: Record<string, string[]>
) {
  const differ: Record<string, { other: string[]; react: string[] }> = {};
  const missing: string[] = [];
  for (const [slot, classes] of Object.entries(react)) {
    const theirs = other[slot];
    if (!theirs) {
      missing.push(slot);
    } else if (classes.join(" ") !== theirs.join(" ")) {
      differ[slot] = { other: theirs, react: classes };
    }
  }
  return { differ, missing };
}

async function inReact(node: ReactNode) {
  const view = render(node);
  await act(() => wait(30));
  const found = anatomy(view.container);
  cleanup();
  return found;
}

async function inWeb(html: string) {
  const container = document.body.appendChild(document.createElement("div"));
  container.innerHTML = html;
  await wait(60);
  const found = anatomy(container);
  container.remove();
  return found;
}

async function inVue(draw: () => VNodeChild) {
  const container = document.body.appendChild(document.createElement("div"));
  const app = createApp({ render: draw });
  app.mount(container);
  await nextTick();
  await wait(60);
  const found = anatomy(container);
  app.unmount();
  container.remove();
  return found;
}

/** A Svelte component on the page, until `remove`. */
async function svelteView(
  component: unknown,
  props: Record<string, unknown> = {}
) {
  const container = document.body.appendChild(document.createElement("div"));
  const app = mount(component as Component, { props, target: container });
  flushSync();
  await wait(60);
  return {
    container,
    remove: async () => {
      await unmount(app);
      container.remove();
    },
  };
}

async function inSvelte(component: unknown, props?: Record<string, unknown>) {
  const view = await svelteView(component, props);
  const found = anatomy(view.container);
  await view.remove();
  return found;
}

const NOTES = [
  { id: "a", length: 1, pitch: 60, start: 0, velocity: 0.8 },
  { id: "b", length: 2, pitch: 64, start: 2, velocity: 0.5 },
];

describe("a styled editor in Vue, in Svelte and as a custom element", () => {
  test("the transport bar draws the React bar's parts, in its classes", async () => {
    const react = await inReact(
      <Transport
        aria-label="Transport"
        automatable
        countable
        metronomable
        punchable
        recordable
      />
    );
    const switches = {
      automatable: "",
      countable: "",
      metronomable: "",
      punchable: "",
      recordable: "",
    };
    const web = await inWeb(
      `<audio-ui-transport aria-label="Transport" ${Object.keys(switches).join(" ")}></audio-ui-transport>`
    );
    const vue = await inVue(() =>
      h(TransportVue, { "aria-label": "Transport", ...switches })
    );
    const svelte = await inSvelte(TransportSvelte, {
      "aria-label": "Transport",
      automatable: true,
      countable: true,
      metronomable: true,
      punchable: true,
      recordable: true,
    });
    expect(Object.keys(react)).toContain("transport-automation-arm");
    expect(compared(react, web)).toStrictEqual({ differ: {}, missing: [] });
    expect(compared(react, vue)).toStrictEqual({ differ: {}, missing: [] });
    expect(compared(react, svelte)).toStrictEqual({ differ: {}, missing: [] });
  });

  test("the piano roll draws the React roll's parts, in its classes", async () => {
    const react = await inReact(
      <Timeline duration={8}>
        <Roll.PianoRoll defaultValue={NOTES} maxPitch={67} minPitch={60}>
          <Roll.PianoRollViewport>
            <Roll.PianoRollStrip
              className="flex-1"
              lead={<Roll.PianoRollKeys />}
            >
              <Roll.PianoRollGrid accentStep={4} gridStep={1} />
            </Roll.PianoRollStrip>
            <Roll.PianoRollLanes>
              <Roll.PianoRollStrip
                className="border-t"
                lead={<Roll.PianoRollVelocityScale />}
              >
                <Roll.PianoRollVelocity accentStep={4} gridStep={1} />
              </Roll.PianoRollStrip>
            </Roll.PianoRollLanes>
          </Roll.PianoRollViewport>
        </Roll.PianoRoll>
      </Timeline>
    );
    const web = await inWeb(
      `<audio-ui-timeline duration="8"><audio-ui-piano-roll default-value='${JSON.stringify(NOTES)}' max-pitch="67" min-pitch="60" viewport velocity grid-step="1" accent-step="4"></audio-ui-piano-roll></audio-ui-timeline>`
    );
    const vue = await inVue(() =>
      h(TimelineVue.Root, { duration: 8 }, () =>
        h(PianoRollVue, {
          accentStep: 4,
          defaultValue: NOTES,
          gridStep: 1,
          maxPitch: 67,
          minPitch: 60,
          velocity: true,
          viewport: true,
        })
      )
    );
    const svelte = await inSvelte(PianoRollSvelte, {
      accentStep: 4,
      defaultValue: NOTES,
      gridStep: 1,
      maxPitch: 67,
      minPitch: 60,
      velocity: true,
      viewport: true,
    });
    expect(Object.keys(react)).toEqual(
      expect.arrayContaining([
        "piano-key",
        "piano-roll-note",
        "piano-roll-note-end",
        "piano-roll-velocity",
        "piano-roll-velocity-scale-mark",
      ])
    );
    expect(compared(react, web)).toStrictEqual({ differ: {}, missing: [] });
    expect(compared(react, vue)).toStrictEqual({ differ: {}, missing: [] });
    expect(compared(react, svelte)).toStrictEqual({ differ: {}, missing: [] });
  });

  test("the custom element's lanes follow its velocity and chance, and its lines its grid step, as the React roll's follow its props", async () => {
    const container = document.body.appendChild(document.createElement("div"));
    container.innerHTML = `<audio-ui-piano-roll default-value='${JSON.stringify(NOTES)}' max-pitch="67" min-pitch="60" velocity grid-step="1"></audio-ui-piano-roll>`;
    await wait(60);
    const roll = container.querySelector("audio-ui-piano-roll") as HTMLElement;
    const lanes = () =>
      [
        ...container.querySelectorAll('[data-slot="piano-roll-velocity-lane"]'),
      ].map((lane) => lane.getAttribute("aria-label"));
    expect(lanes()).toEqual(["Velocity"]);
    const lines = () =>
      [...container.querySelectorAll<HTMLElement>("[data-lane-stretch]")].map(
        (layer) => layer.style.backgroundSize
      );
    expect(lines()).toEqual([
      "calc(var(--timeline-unit) * 1) 100%",
      "calc(var(--timeline-unit) * 1) 100%",
    ]);
    roll.setAttribute("grid-step", "0.5");
    await wait(10);
    expect(new Set(lines())).toEqual(
      new Set(["calc(var(--timeline-unit) * 0.5) 100%"])
    );
    roll.setAttribute("chance", "");
    await wait(10);
    expect(lanes()).toEqual(["Velocity", "Chance"]);
    roll.removeAttribute("velocity");
    roll.removeAttribute("chance");
    await wait(10);
    expect(lanes()).toEqual([]);
    expect(
      container.querySelector('[data-slot="piano-roll-lanes"]')
    ).toBeNull();
    container.remove();
  });

  test("the Svelte bar's menu presses its own switches, and holds the app's items", async () => {
    const reported: boolean[] = [];
    const { container, remove } = await svelteView(BarSvelte, {
      metronomable: true,
      onMetronomeChange: (on: boolean) => reported.push(on),
    });
    const metronome = container.querySelector(
      '[data-slot="transport-metronome"]'
    );
    const item = () =>
      [...document.querySelectorAll('[role="menuitemcheckbox"]')].find((row) =>
        row.textContent?.includes("Metronome")
      ) as HTMLElement;
    container
      .querySelector<HTMLElement>('[data-part="transport-more"]')
      ?.click();
    await wait(30);
    expect(item().getAttribute("aria-checked")).toBe("false");
    expect(
      [...document.querySelectorAll('[role="menuitem"]')].map((row) =>
        row.textContent?.trim()
      )
    ).toEqual(["Export"]);
    item().click();
    await wait(30);
    expect(reported).toEqual([true]);
    expect(metronome?.getAttribute("aria-pressed")).toBe("true");
    expect(container.textContent).toContain("Tempo");
    await remove();
  });

  test("the Svelte plot dresses an area and a line apart, the author's classes after its own", async () => {
    const { container, remove } = await svelteView(PlotSvelte);
    const [area, line] = container.querySelectorAll('[data-slot="plot-curve"]');
    expect(area?.classList.contains("cn-plot-area")).toBe(true);
    expect(area?.classList.contains("cn-plot-curve")).toBe(false);
    expect(line?.classList.contains("cn-plot-curve")).toBe(true);
    expect([...(line?.classList ?? [])].at(-1)).toBe("mine");
    await remove();
  });

  test.each([
    [
      "custom element",
      async () => {
        const container = document.body.appendChild(
          document.createElement("div")
        );
        container.innerHTML = `<audio-ui-waveform duration="2"><audio-ui-waveform-control><audio-ui-waveform-wave></audio-ui-waveform-wave></audio-ui-waveform-control></audio-ui-waveform>`;
        Object.assign(container.firstElementChild as HTMLElement, {
          channels: [new Float32Array(64)],
        });
        await wait(60);
        return () => container.remove();
      },
    ],
    [
      "Svelte waveform",
      async () => {
        const { remove } = await svelteView(WaveformSvelte, {
          channels: [new Float32Array(64)],
          duration: 2,
        });
        return remove;
      },
    ],
  ])(
    "the %s paints its sound on the GPU unless given another paint, as the React waveform does",
    async (_name, draw) => {
      const asked = new Set<string | null>();
      const before = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        kind: string
      ) {
        if (kind === "webgl2") {
          asked.add(this.getAttribute("data-slot"));
        }
        return null;
      } as typeof before;
      let remove: (() => unknown) | undefined;
      try {
        remove = await draw();
        expect(asked.has("waveform-wave")).toBe(true);
      } finally {
        HTMLCanvasElement.prototype.getContext = before;
        await remove?.();
      }
    }
  );

  test("the timeline dresses the parts its author writes in the React timeline's classes", async () => {
    const react = await inReact(
      <Timeline duration={8}>
        <TimelineViewport>
          <TimelineRuler />
          <TimelineLane>
            <TimelinePlayhead />
          </TimelineLane>
        </TimelineViewport>
      </Timeline>
    );
    const web = await inWeb(
      `<audio-ui-timeline duration="8"><audio-ui-timeline-viewport><audio-ui-timeline-ruler></audio-ui-timeline-ruler><audio-ui-timeline-lane><audio-ui-timeline-playhead></audio-ui-timeline-playhead></audio-ui-timeline-lane></audio-ui-timeline-viewport></audio-ui-timeline>`
    );
    const vue = await inVue(() =>
      h(TimelineVue.Root, { duration: 8 }, () =>
        h(TimelineVue.Viewport, null, () => [
          h(TimelineVue.Ruler),
          h(TimelineVue.Lane, null, () => h(TimelineVue.Playhead)),
        ])
      )
    );
    const svelte = await inSvelte(TimelineSvelte);
    expect(Object.keys(react)).toContain("timeline-playhead");
    expect(compared(react, web)).toStrictEqual({ differ: {}, missing: [] });
    expect(compared(react, vue)).toStrictEqual({ differ: {}, missing: [] });
    expect(compared(react, svelte)).toStrictEqual({ differ: {}, missing: [] });
  });
});
