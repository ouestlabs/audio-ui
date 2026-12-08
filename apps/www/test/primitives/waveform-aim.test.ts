import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount, setPlatform } from "@ui-sdk/core/testing";
import { followDrag, measured } from "@/registry/primitives/waveform/aim.ts";
import { selectionOf, waveform } from "@/registry/primitives/waveform/core.ts";

setPlatform("other");

const markup =
  '<root aria-label="Take"><control><input aria-label="Position"/><cues></cues><measure></measure><hover></hover><selection><selection-start><selection-start-input aria-label="Selection start"/></selection-start><selection-end><selection-end-input aria-label="Selection end"/></selection-end></selection></control><ruler></ruler></root>';

const settled = () => new Promise((resolve) => setTimeout(resolve, 20));

/** An editor of 100 seconds, 200 px wide: a pixel is half a second. */
function make(options: Record<string, unknown> = {}) {
  const heard: (number | null)[] = [];
  const view = mount(
    waveform,
    {
      cues: [10, 20, 30, 40],
      defaultValue: 50,
      duration: 100,
      onScrub: (time: number | null) => heard.push(time),
      selectable: true,
      step: 1,
      zoomable: true,
      ...options,
    },
    markup
  );
  const part = (name: string) =>
    document.querySelector<HTMLElement>(`[data-slot=waveform-${name}]`);
  for (const name of ["control", "ruler"]) {
    const element = part(name);
    if (element) {
      element.getBoundingClientRect = () => new DOMRect(0, 0, 200, 80);
    }
  }
  for (const name of ["cues", "measure"]) {
    Object.defineProperty(part(name), "clientWidth", { value: 200 });
  }
  const point = (
    type: string,
    clientX: number,
    { mod = false, on = "control", shift = false } = {}
  ) =>
    part(on)?.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        buttons: type === "pointerup" ? 0 : 1,
        cancelable: true,
        clientX,
        ctrlKey: mod,
        pointerId: 1,
        pointerType: "mouse",
        shiftKey: shift,
      })
    );
  const key = (type: "keydown" | "keyup") =>
    window.dispatchEvent(
      new KeyboardEvent(type, { ctrlKey: type === "keydown", key: "Control" })
    );
  const lines = (name: string) =>
    [...(part(name)?.children ?? [])].map((line) => line.textContent);
  return { heard, key, lines, part, point, view };
}

describe("following a drag", () => {
  const onTens = (value: number) =>
    Math.abs(value - Math.round(value / 10) * 10) <= 1
      ? Math.round(value / 10) * 10
      : value;

  it("goes a quarter as far when fine, and onto nothing", () => {
    const go = followDrag({ at: 10, fine: true, to: 10 }, onTens);
    expect(go(12, true)).toBe(10.5);
    expect(go(50, true)).toBe(20);
    expect(go(52, true)).toBe(20.5);
  });

  it("turns fine, and back, from where it is", () => {
    const go = followDrag({ at: 10, fine: false, to: 10 }, onTens);
    expect(go(25, false)).toBe(25);
    expect(go(33, true)).toBe(27);
    expect(go(34, false)).toBe(28);
  });
});

describe("measuring", () => {
  it("goes to the nearer end, or to both from inside", () => {
    expect(measured(5, [10, 20])).toStrictEqual([[5, 10]]);
    expect(measured(30, [10, 20])).toStrictEqual([[20, 30]]);
    expect(measured(12, [10, 20])).toStrictEqual([
      [10, 12],
      [12, 20],
    ]);
    expect(measured(10, [10, 20])).toStrictEqual([]);
    expect(measured(7, [7, 7])).toStrictEqual([]);
  });
});

describe("mod held over an editor", () => {
  it("shows every cue and lights the one a press takes", () => {
    const { key, lines, part, point, view } = make();
    try {
      point("pointermove", 43);
      expect(view.state.aim).toBeNull();
      expect(view.api.hover.get()).toBe(21.5);
      // The pointer still, the key alone.
      key("keydown");
      expect(lines("cues")).toHaveLength(4);
      expect(view.state.lit).toBe(20);
      expect(view.state.aim).toMatchObject({ cue: 20, time: 20 });
      expect(view.api.hover.get()).toBe(20);
      expect(part("control")?.hasAttribute("data-aiming")).toBe(true);
      point("pointerdown", 43, { mod: true });
      point("pointerup", 43, { mod: true });
      expect(view.state.value).toBe(20);
      key("keyup");
      expect(view.state.aim).toBeNull();
      expect(view.state.lit).toBeNull();
      expect(lines("cues")).toHaveLength(0);
    } finally {
      view.unmount();
    }
  });

  it("measures to the caret, then to the selection", () => {
    const { lines, point, view } = make();
    try {
      point("pointermove", 140, { mod: true });
      expect(view.state.aim?.distances).toStrictEqual([[50, 70]]);
      expect(lines("measure")).toHaveLength(1);
      expect(lines("measure")[0]).toContain("0:20");
      view.api.setSelection([60, 90]);
      expect(view.state.aim?.distances).toStrictEqual([
        [60, 70],
        [70, 90],
      ]);
      expect(lines("measure")).toHaveLength(2);
      point("pointerleave", 140);
      expect(view.state.aim).toBeNull();
      expect(view.api.hover.get()).toBeNull();
    } finally {
      view.unmount();
    }
  });

  it("lets go when the page is left with the key down", () => {
    const { point, view } = make();
    try {
      point("pointermove", 140, { mod: true });
      window.dispatchEvent(new Event("blur"));
      expect(view.state.aim).toBeNull();
    } finally {
      view.unmount();
    }
  });

  it("follows the window that moves under a still pointer", () => {
    const { point, view } = make();
    try {
      point("pointermove", 100, { mod: true });
      view.api.setRange([0, 50]);
      expect(view.state.aim?.time).toBe(25);
    } finally {
      view.unmount();
    }
  });

  it("leaves a plain waveform, and Command off Apple, alone", () => {
    const { point, view } = make({ selectable: false });
    try {
      point("pointermove", 43, { mod: true });
      expect(view.state.aim).toBeNull();
      expect(view.api.hover.get()).toBe(21.5);
    } finally {
      view.unmount();
    }
  });
});

describe("a drag with mod held", () => {
  it("draws a quarter as far, snapping to nothing", async () => {
    const { heard, point, view } = make();
    try {
      // On the cue at 20, then 40 px right: 20 s, of which a quarter.
      point("pointerdown", 41, { mod: true });
      point("pointermove", 81, { mod: true });
      await settled();
      expect(selectionOf(view.state)?.[0]).toBe(20);
      expect(selectionOf(view.state)?.[1]).toBeCloseTo(25, 2);
      expect(view.state.aim).toMatchObject({ cue: null, distances: [] });
      // Within reach of the cue at 30, and not on it.
      point("pointermove", 117, { mod: true });
      await settled();
      expect(selectionOf(view.state)?.[1]).toBeCloseTo(29.5, 2);
      expect(view.state.lit).toBeNull();
      expect(heard.at(-1)).toBeCloseTo(29.5, 2);
      point("pointerup", 117, { mod: true });
      await settled();
      expect(view.state.selection?.[0]).toBe(20);
      expect(view.state.selection?.[1]).toBeCloseTo(29.5, 2);
    } finally {
      view.unmount();
    }
  });

  it("turns fine when the key is pressed on the way, with no jump", async () => {
    const { key, point, view } = make();
    try {
      point("pointerdown", 120);
      point("pointermove", 140);
      await settled();
      key("keydown");
      expect(selectionOf(view.state)?.[1]).toBeCloseTo(70, 2);
      point("pointermove", 148, { mod: true });
      await settled();
      expect(selectionOf(view.state)?.[1]).toBeCloseTo(71, 2);
      key("keyup");
      point("pointermove", 152);
      await settled();
      expect(selectionOf(view.state)?.[1]).toBeCloseTo(73, 2);
      point("pointerup", 152);
    } finally {
      view.unmount();
    }
  });

  it("keeps a selection of less than a pixel", async () => {
    const { point, view } = make();
    try {
      point("pointerdown", 120, { mod: true });
      point("pointermove", 123, { mod: true });
      await settled();
      point("pointerup", 123, { mod: true });
      await settled();
      expect(view.state.selection?.[1]).toBeCloseTo(60.375, 2);
    } finally {
      view.unmount();
    }
  });

  it.each([
    ["selection-end", 121, 161, [40, 65]],
    ["selection-start", 81, 41, [35, 60]],
  ] as const)(
    "moves the %s finely, from where it is",
    async (on, from, to, expected) => {
      const { point, view } = make({ cues: [], defaultSelection: [40, 60] });
      try {
        point("pointerdown", from, { mod: true, on });
        point("pointermove", to, { mod: true });
        await settled();
        point("pointerup", to, { mod: true });
        await settled();
        expect(view.state.selection?.[0]).toBeCloseTo(expected[0], 2);
        expect(view.state.selection?.[1]).toBeCloseTo(expected[1], 2);
      } finally {
        view.unmount();
      }
    }
  );

  it("moves the caret's line and a Shift sum finely too", async () => {
    const { point, view } = make({ cues: [] });
    try {
      point("pointerdown", 100, { mod: true });
      point("pointermove", 120, { mod: true });
      await settled();
      point("pointerup", 120, { mod: true });
      expect(view.state.value).toBe(52.5);
      point("pointerdown", 140, { mod: true, shift: true });
      point("pointermove", 160, { mod: true, shift: true });
      await settled();
      point("pointerup", 160, { mod: true, shift: true });
      expect(selectionOf(view.state)).toStrictEqual([52.5, 72.5]);
    } finally {
      view.unmount();
    }
  });

  it("moves a region finely", async () => {
    const { part, view } = make();
    try {
      const control = part("control");
      const region = view.api.regionFor(
        { defaultValue: [20, 40], region: "loop" },
        true
      );
      if (control) {
        const at = (type: string, clientX: number) =>
          new PointerEvent(type, {
            bubbles: true,
            clientX,
            ctrlKey: true,
            pointerId: 1,
          });
        region.press("end", at("pointerdown", 80), control, control);
        control.dispatchEvent(at("pointermove", 100));
        await settled();
        control.dispatchEvent(at("pointerup", 100));
      }
      expect(region.getSnapshot().value).toStrictEqual([20, 42.5]);
    } finally {
      view.unmount();
    }
  });
});

describe("an agent aims and measures too", () => {
  it("reads the cues, the one a press takes and the distance, and places finely", async () => {
    const { lines, view } = make();
    try {
      const agent = createAgent();
      const entry = () =>
        agent.snapshot().find((found) => found.label === "Take") as
          | Record<string, unknown>
          | undefined;
      const act = (action: string, ...args: unknown[]) =>
        agent.act({ steps: [{ action, args, ref: "Take" }] });
      expect((await act("aim", 21)).ok).toBe(true);
      expect(entry()?.aim).toStrictEqual({
        cue: 20,
        cues: [10, 20, 30, 40],
        distances: [[20, 50]],
        decibels: null,
        frequency: null,
        level: null,
        channel: null,
        time: 20,
      });
      // The person sees what the agent aims at.
      expect(lines("cues")).toHaveLength(4);
      // What an agent sets goes onto nothing, as a fine drag does.
      await act("setSelection", [20.5, 29.5]);
      expect(entry()?.selection).toStrictEqual([20.5, 29.5]);
      await act("clearAim");
      expect(entry()?.aim).toBeNull();
    } finally {
      view.unmount();
    }
  });

  it("is told when there is nothing to aim at", async () => {
    const { view } = make({ selectable: false });
    try {
      const result = await createAgent().act({
        steps: [{ action: "aim", args: [21], ref: "Take" }],
      });
      expect(result.error?.message).toContain("selectable");
    } finally {
      view.unmount();
    }
  });
});
