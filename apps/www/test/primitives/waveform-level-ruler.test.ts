import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import { waveform } from "@/registry/primitives/waveform/core.ts";
import {
  formatFrequency,
  frequencyAt,
} from "@/registry/primitives/waveform/frequencies.ts";

const markup =
  '<root aria-label="Take"><control><level-lines/><gaps/><input aria-label="Position"/></control><level-ruler><level-input aria-label="Levels"/></level-ruler></root>';

/** Two rows of 100 px and the gap between them. */
const HEIGHT = 204;
const ROWS = '[data-slot="waveform-level-ruler"] > [data-slot$=level-row]';

/** A zoomable sound of two channels, each row 100 px high, that records where its levels go. */
function make(options: Record<string, unknown> = {}) {
  const changes: { levels: readonly [number, number]; reason: string }[] = [];
  const held = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "clientHeight"
  );
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    value: HEIGHT,
  });
  const view = mount(
    waveform,
    {
      channels: [new Float32Array(8), new Float32Array(8)],
      cues: [10, 20],
      duration: 100,
      onLevelsChange: (
        levels: readonly [number, number],
        { reason }: { reason: string }
      ) => {
        changes.push({ levels, reason });
      },
      selectable: true,
      zoomable: true,
      ...options,
    },
    markup
  );
  const control = document.querySelector("[data-slot$=control]");
  if (control) {
    control.getBoundingClientRect = () => new DOMRect(0, 0, 200, HEIGHT);
  }
  const rows = [...document.querySelectorAll<HTMLElement>(ROWS)];
  for (const [index, row] of rows.entries()) {
    row.getBoundingClientRect = () => new DOMRect(200, index * 104, 40, 100);
  }
  return {
    changes,
    labels: () =>
      [...(rows[0]?.children ?? [])].map(({ textContent }) => textContent),
    rows,
    unmount: () => {
      view.unmount();
      if (held) {
        Object.defineProperty(HTMLElement.prototype, "clientHeight", held);
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, "clientHeight");
      }
    },
    view,
  };
}

/** A wheel over `row`, with what happy-dom's own constructor leaves out. */
function wheel(
  row: HTMLElement | undefined,
  { clientY = 0, ctrlKey = false, ...init }: WheelEventInit
) {
  const event = new WheelEvent("wheel", {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  Object.defineProperties(event, {
    clientX: { value: 210 },
    clientY: { value: clientY },
    ctrlKey: { value: ctrlKey },
  });
  row?.dispatchEvent(event);
  return event;
}

const press = (type: string, clientY: number) =>
  new PointerEvent(type, {
    bubbles: true,
    button: 0,
    cancelable: true,
    clientX: 210,
    clientY,
    isPrimary: true,
    pointerId: 1,
    pointerType: "mouse",
  });

describe("the level ruler", () => {
  it("has one row for every channel in one lane, in every view, and one each split or with tracks", () => {
    const counted = (options: Record<string, unknown>) => {
      const { rows, unmount } = make({
        waveLook: { lanes: "one" },
        ...options,
      });
      const gaps = document.querySelectorAll(
        '[data-slot="waveform-gaps"] > [data-slot="waveform-gap"]'
      );
      const found = [rows.length, gaps.length];
      unmount();
      return found;
    };
    expect(counted({})).toEqual([1, 0]);
    expect(counted({ view: "spectrogram" })).toEqual([1, 0]);
    expect(counted({ view: "notes" })).toEqual([1, 0]);
    expect(counted({ waveLook: { lanes: "split" } })).toEqual([2, 1]);
    expect(
      counted({ view: "spectrogram", waveLook: { lanes: "split" } })
    ).toEqual([2, 1]);
    const tracks = ["Kick", "Snare"].map((name) => ({
      channels: [new Float32Array(8)],
      name,
    }));
    expect(counted({ channels: undefined, tracks })[0]).toBe(2);
  });

  it("marks the levels of each channel, and the lines behind the sound the same", () => {
    const { labels, rows, unmount } = make();
    try {
      expect(rows).toHaveLength(2);
      expect(labels()[0]).toBe("0dB");
      const places = (slot: string) =>
        [
          ...document.querySelectorAll<HTMLElement>(
            `[data-slot="${slot}"] [data-slot="waveform-level"]`
          ),
        ].map(({ style }) => style.top);
      expect(places("waveform-level-lines")).toStrictEqual(
        places("waveform-level-ruler")
      );
    } finally {
      unmount();
    }
  });

  it("keeps the channels apart, over the sound and beside it, and one alone whole", () => {
    const strips = () =>
      [
        ...document.querySelectorAll<HTMLElement>('[data-slot="waveform-gap"]'),
      ].map(({ style }) => [style.top, style.height]);
    const { unmount } = make();
    try {
      expect(strips()).toStrictEqual([
        ["100px", "4px"],
        ["100px", "4px"],
      ]);
    } finally {
      unmount();
    }
    const mono = make({ channels: [new Float32Array(8)] });
    try {
      expect(strips()).toStrictEqual([]);
    } finally {
      mono.unmount();
    }
  });

  it("reads the pointer's level in the channel it is over, and none between two", () => {
    const { rows, unmount, view } = make();
    const control = document.querySelector("[data-slot$=control]");
    const aimAt = (clientY: number) => {
      const event = new PointerEvent("pointermove", {
        bubbles: true,
        clientX: 100,
        clientY,
        ctrlKey: true,
        metaKey: true,
      });
      control?.dispatchEvent(event);
      return view.state.aim;
    };
    const read = () =>
      rows.map(
        (row) => row.querySelector('[data-slot$="level-aim"]')?.textContent
      );
    try {
      expect(aimAt(129)).toMatchObject({ channel: 1, level: 0.5 });
      expect(read()).toStrictEqual([undefined, "-6"]);
      expect(aimAt(102)).toMatchObject({ channel: null, level: null });
      expect(read()).toStrictEqual([undefined, undefined]);
    } finally {
      unmount();
    }
  });

  it("writes sample values when asked", () => {
    const { labels, unmount } = make({ levelUnit: "linear" });
    try {
      expect(labels()).toContain("0.5");
    } finally {
      unmount();
    }
  });

  it("zooms with Ctrl and the wheel, keeping the level under the pointer in its own row", () => {
    const { changes, rows, unmount, view } = make();
    try {
      // A quarter of the way down the second row, the level is 0.5.
      const event = wheel(rows[1], {
        clientY: 129,
        ctrlKey: true,
        deltaY: -40,
      });
      expect(event.defaultPrevented).toBe(true);
      const [low, high] = view.state.levels;
      expect(high - low).toBeLessThan(2);
      expect(high - (high - low) / 4).toBeCloseTo(0.5);
      expect(changes.at(-1)?.reason).toBe("wheel");
      expect(view.state.range).toBeNull();
    } finally {
      unmount();
    }
  });

  it("scrolls with the wheel when zoomed in, over the sound too, and leaves it to the page when not", () => {
    const { rows, unmount, view } = make();
    try {
      expect(wheel(rows[0], { deltaY: 10 }).defaultPrevented).toBe(false);
      view.api.setLevels([-0.5, 0.5]);
      wheel(rows[0], { deltaY: -10 });
      expect(view.state.levels[1]).toBeCloseTo(0.6);
      view.api.wheel(new WheelEvent("wheel", { deltaY: 10 }));
      expect(view.state.levels[1]).toBeCloseTo(0.5);
      view.api.wheel(new WheelEvent("wheel", { deltaY: 10_000 }));
      expect(view.state.levels).toStrictEqual([-1, 0]);
    } finally {
      unmount();
    }
  });

  it("is dragged, held to full scale, and a double-click shows all of it", () => {
    const { changes, rows, unmount, view } = make({
      defaultLevels: [-0.5, 0.5],
    });
    try {
      const [row] = rows;
      row?.dispatchEvent(press("pointerdown", 50));
      row?.dispatchEvent(press("pointermove", 70));
      expect(view.state.levels[1]).toBeCloseTo(0.7);
      row?.dispatchEvent(press("pointermove", 500));
      expect(view.state.levels).toStrictEqual([0, 1]);
      row?.dispatchEvent(press("pointerup", 500));
      expect(changes.at(-1)?.reason).toBe("drag");
      row?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
      expect(view.state.levels).toStrictEqual([-1, 1]);
    } finally {
      unmount();
    }
  });

  it("is moved from the keyboard, and says what it shows", () => {
    const { unmount, view } = make({ defaultLevels: [-0.5, 0.5] });
    try {
      const input = document.querySelector('[data-slot$="level-input"]');
      const key = (name: string) =>
        input?.dispatchEvent(
          new KeyboardEvent("keydown", { bubbles: true, key: name })
        );
      expect(input?.getAttribute("aria-valuetext")).toBe("-50% to 50%");
      key("ArrowUp");
      expect(view.state.levels[1]).toBeCloseTo(0.6);
      key("End");
      expect(view.state.levels).toStrictEqual([0, 1]);
      key("0");
      expect(view.state.levels).toStrictEqual([-1, 1]);
      key("-");
      expect(view.state.levels[1]).toBeCloseTo(1.25);
      key("+");
      expect(view.state.levels[1]).toBeCloseTo(1);
    } finally {
      unmount();
    }
  });

  it("stays as it is when it cannot be zoomed, or an app refuses", () => {
    const { rows, unmount, view } = make({ zoomable: false });
    try {
      wheel(rows[0], { ctrlKey: true, deltaY: -40 });
      rows[0]?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
      expect(view.state.levels).toStrictEqual([-1, 1]);
    } finally {
      unmount();
    }
    const refused = make({
      onLevelsChange: (_levels: unknown, details: { cancel: () => void }) =>
        details.cancel(),
    });
    try {
      wheel(refused.rows[0], { ctrlKey: true, deltaY: -40 });
      expect(refused.view.state.levels).toStrictEqual([-1, 1]);
    } finally {
      refused.unmount();
    }
  });
});

describe("an agent and the levels", () => {
  it("reads them, sets them, shows all and aims at one", async () => {
    const { labels, unmount, view } = make();
    const agent = createAgent();
    const entry = () =>
      agent.snapshot().find((found) => found.label === "Take") as
        | Record<string, unknown>
        | undefined;
    const act = (action: string, ...args: unknown[]) =>
      agent.act({ steps: [{ action, args, ref: "Take" }] });
    try {
      expect(entry()?.levels).toStrictEqual([-1, 1]);
      expect((await act("setLevels", [-0.1, 0.1])).ok).toBe(true);
      expect(entry()?.levels).toStrictEqual([-0.1, 0.1]);
      expect((await act("setLevels", [1, -1])).ok).toBe(false);
      expect((await act("aim", 40, 0.05)).ok).toBe(true);
      expect(entry()?.aim).toMatchObject({ level: 0.05, time: 40 });
      expect(labels()).toContain("-26");
      const aimed = () =>
        document.querySelectorAll(
          '[data-slot="waveform-level-ruler"] [data-slot$="level-aim"]'
        ).length;
      expect(aimed()).toBe(2);
      await act("aim", 40, 0.05, 1);
      expect(entry()?.aim).toMatchObject({ channel: 1, level: 0.05 });
      expect(aimed()).toBe(1);
      await act("showAllLevels");
      expect(view.state.levels).toStrictEqual([-1, 1]);
    } finally {
      unmount();
    }
  });
});

describe("the frequency axis of a spectrogram", () => {
  /** A second of sound at 44.1 kHz shown as a spectrogram, that records where its frequencies go. */
  const spectrum = (options: Record<string, unknown> = {}) => {
    const moves: { frequencies: readonly [number, number]; reason: string }[] =
      [];
    const made = make({
      channels: [new Float32Array(44_100), new Float32Array(44_100)],
      cues: [],
      duration: 1,
      onFrequenciesChange: (
        frequencies: readonly [number, number],
        { reason }: { reason: string }
      ) => {
        moves.push({ frequencies, reason });
      },
      view: "spectrogram",
      ...options,
    });
    return { ...made, moves };
  };

  it("marks hertz, and the gestures of the levels move the frequencies in their place", () => {
    const { changes, labels, moves, rows, unmount, view } = spectrum();
    try {
      expect(labels()).toContain("1k");
      expect(labels().at(-1)).toBe("20");
      wheel(rows[0], { clientY: 50, ctrlKey: true, deltaY: -40 });
      const [low, high] = view.state.frequencies;
      expect(high - low).toBeLessThan(1);
      expect((low + high) / 2).toBeCloseTo(0.5);
      expect(moves.at(-1)?.reason).toBe("wheel");
      expect(changes).toHaveLength(0);
      expect(view.state.levels).toStrictEqual([-1, 1]);
      view.api.wheel(new WheelEvent("wheel", { deltaY: 10_000 }));
      expect(view.state.frequencies[0]).toBe(0);
      rows[0]?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
      expect(view.state.frequencies).toStrictEqual([0, 1]);
      wheel(rows[0], { ctrlKey: true, deltaY: 40 });
      expect(view.state.frequencies).toStrictEqual([0, 1]);
    } finally {
      unmount();
    }
  });

  it("is moved from the keyboard, and says what it shows in hertz", () => {
    const { unmount, view } = spectrum({ defaultFrequencies: [0.25, 0.75] });
    try {
      const input = document.querySelector('[data-slot$="level-input"]');
      const key = (name: string) =>
        input?.dispatchEvent(
          new KeyboardEvent("keydown", { bubbles: true, key: name })
        );
      expect(input?.getAttribute("aria-valuetext")).toBe("115 to 3.83k Hz");
      expect(input?.getAttribute("min")).toBe("0.25");
      key("ArrowUp");
      expect(view.state.frequencies[1]).toBeCloseTo(0.8);
      key("Home");
      expect(view.state.frequencies).toStrictEqual([0, 0.5]);
      key("End");
      expect(view.state.frequencies).toStrictEqual([0.5, 1]);
      key("0");
      expect(view.state.frequencies).toStrictEqual([0, 1]);
    } finally {
      unmount();
    }
  });

  it("reads the pointer's frequency in the row it is over, written on the ruler", () => {
    const { rows, unmount, view } = spectrum();
    const control = document.querySelector("[data-slot$=control]");
    const aimAt = (clientY: number) => {
      control?.dispatchEvent(
        new PointerEvent("pointermove", {
          bubbles: true,
          clientX: 100,
          clientY,
          ctrlKey: true,
          metaKey: true,
        })
      );
      return view.state.aim;
    };
    const read = () =>
      rows.map(
        (row) => row.querySelector('[data-slot$="level-aim"]')?.textContent
      );
    try {
      const hz = frequencyAt("log", 0.75, 22_050);
      const aim = aimAt(129);
      expect(aim).toMatchObject({ channel: 1, decibels: null, level: null });
      expect(aim?.frequency).toBeCloseTo(hz);
      expect(read()).toStrictEqual([undefined, formatFrequency(hz)]);
      expect(aimAt(102)).toMatchObject({ channel: null, frequency: null });
    } finally {
      unmount();
    }
  });

  it("is aimed at by an agent in hertz", async () => {
    const { rows, unmount } = spectrum();
    const agent = createAgent();
    try {
      const done = await agent.act({
        steps: [{ action: "aim", args: [0.5, 1000, 0], ref: "Take" }],
      });
      expect(done.ok).toBe(true);
      const entry = agent
        .snapshot()
        .find((found) => found.label === "Take") as Record<string, unknown>;
      expect(entry.aim).toMatchObject({
        channel: 0,
        frequency: 1000,
        level: null,
        time: 0.5,
      });
      expect(
        rows[0]?.querySelector('[data-slot$="level-aim"]')?.textContent
      ).toBe("1k");
    } finally {
      unmount();
    }
  });

  it("is read, set and spaced by an agent, which can change the view", async () => {
    const { labels, unmount } = make({
      channels: [new Float32Array(44_100)],
      cues: [],
      duration: 1,
    });
    const agent = createAgent();
    const entry = () =>
      agent.snapshot().find((found) => found.label === "Take") as
        | Record<string, unknown>
        | undefined;
    const act = (action: string, ...args: unknown[]) =>
      agent.act({ steps: [{ action, args, ref: "Take" }] });
    try {
      expect(entry()?.view).toBe("wave");
      expect((await act("setFrequencies", [0, 0.5])).ok).toBe(false);
      expect((await act("setView", "spectrogram")).ok).toBe(true);
      expect(entry()?.view).toBe("spectrogram");
      expect((await act("setFrequencies", [0.5, 1])).ok).toBe(true);
      expect(entry()?.frequencies).toStrictEqual([0.5, 1]);
      expect((await act("setFrequencies", [1, 0])).ok).toBe(false);
      expect(entry()?.frequencyScale).toBe("log");
      expect((await act("setFrequencyScale", "lin")).ok).toBe(true);
      expect(entry()?.frequencyScale).toBe("lin");
      expect(labels()).toContain("20k");
      expect((await act("setFrequencyScale", "bark")).ok).toBe(false);
      expect((await act("setView", "bars")).ok).toBe(false);
    } finally {
      unmount();
    }
  });
});
