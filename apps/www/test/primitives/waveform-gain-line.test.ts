import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import { waveform } from "@/registry/primitives/waveform/core.ts";
import type { WaveformEdit } from "@/registry/primitives/waveform/edits.ts";
import {
  gainAt,
  lineChange,
  lineOf,
  lineUnder,
  type WaveformGainPoint,
  withMoved,
  withPoint,
} from "@/registry/primitives/waveform/gain-line.ts";

const LINE: readonly WaveformGainPoint[] = [
  [20, 0],
  [40, -12],
];

describe("the gain line", () => {
  it("is straight between its points, flat past its ends, and 0 with none", () => {
    expect([0, 20, 30, 40, 90].map((time) => gainAt(LINE, time))).toEqual([
      0, 0, -6, -12, -12,
    ]);
    expect(gainAt([], 5)).toBe(0);
  });

  it("holds its points in order, inside the sound and its gains", () => {
    expect(
      lineOf(
        [
          [120, 40],
          [10, -90],
          [Number.NaN, 0],
        ],
        100
      )
    ).toEqual([
      [10, -36],
      [100, 12],
    ]);
  });

  it("takes a point where it goes, and moves one no further than those beside it", () => {
    expect(withPoint(LINE, [30, -6])).toEqual({
      index: 1,
      points: [
        [20, 0],
        [30, -6],
        [40, -12],
      ],
    });
    expect(withMoved(LINE, 0, [70, 3], 100)[0]).toEqual([40, 3]);
    expect(withMoved(LINE, 1, [5, -99], 100)[1]).toEqual([20, -36]);
  });

  it("is under the pointer by its nearest point, else between two", () => {
    const reach = { db: 2, time: 3 };
    expect(lineUnder(LINE, [21, 1], reach)).toBe(0);
    expect(lineUnder(LINE, [30, -5], reach)).toBe("line");
    expect(lineUnder(LINE, [30, 5], reach)).toBeNull();
  });

  it("changes the sound drawn by what is new in it alone", () => {
    expect(lineChange(LINE, LINE, 100)).toEqual([{ db: 0, from: 0, to: 100 }]);
    expect(lineChange([], [[50, -6]], 100)).toEqual([
      { db: -6, from: 0, to: 100 },
    ]);
    const step: readonly WaveformGainPoint[] = [
      [50, 0],
      [50, -6],
    ];
    expect(lineChange([], step, 100)).toEqual([
      { db: 0, from: 0, to: 50 },
      { db: -6, from: 50, to: 100 },
    ]);
    const ramp = lineChange([], LINE, 100);
    expect(ramp).toHaveLength(26);
    expect(ramp.at(-1)).toEqual({ db: -12, from: 40, to: 100 });
  });
});

const markup = `<root aria-label="Take"><control><wave/>
  <gain-line><gain-line-input aria-label="Gain line"/></gain-line>
  <input aria-label="Position"/></control></root>`;

/** A pointer's moves are heard once a frame. */
const frame = () => new Promise((resolve) => setTimeout(resolve, 30));

/** An editor of 100 seconds over 200 px, 96 px high: a decibel is a pixel, 0 dB is at 12 and -36 at 48. */
function make(options: Record<string, unknown> = {}) {
  const asked: (WaveformEdit & { points?: unknown })[] = [];
  const view = mount(
    waveform,
    {
      channels: [new Float32Array(1000)],
      duration: 100,
      editable: true,
      gainLine: [],
      onEdit: (edit: WaveformEdit) => {
        asked.push(edit);
      },
      selectable: true,
      ...options,
    },
    markup
  );
  const part = (slot: string) =>
    document.querySelector<HTMLElement>(
      `[data-slot="waveform-${slot}"]`
    ) as HTMLElement;
  const control = part("control");
  control.getBoundingClientRect = () => new DOMRect(0, 0, 200, 96);
  type Place = readonly [number, number];
  const send = (type: string, [clientX, clientY]: Place, init = {}) =>
    control.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        buttons: type === "pointerup" ? 0 : 1,
        cancelable: true,
        clientX,
        clientY,
        pointerId: 1,
        pointerType: "mouse",
        ...init,
      })
    );
  const drag = async (places: readonly Place[], init = {}) => {
    const [first = [0, 0] as const, ...rest] = places;
    send("pointerdown", first);
    for (const place of rest) {
      send("pointermove", place, init);
      // biome-ignore lint/performance/noAwaitInLoops: one frame after another
      await frame();
    }
    return () => send("pointerup", places.at(-1) ?? first, init);
  };
  const click = ([clientX, clientY]: Place, detail: number) =>
    control.dispatchEvent(
      new MouseEvent("click", { bubbles: true, clientX, clientY, detail })
    );
  const key = (name: string, init = {}) =>
    part("gain-line-input").dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        key: name,
        ...init,
      })
    );
  const said = () => part("gain-line-input").getAttribute("aria-valuetext");
  return { asked, click, drag, key, part, said, send, view };
}

describe("a press on the gain line", () => {
  it("puts a point, and leaves the caret and the selection", async () => {
    const { asked, drag, view } = make({ defaultSelection: [10, 30] });
    try {
      const release = await drag([[60, 12]]);
      release();
      expect(asked).toEqual([
        {
          points: [[30, 0]],
          range: [0, 100],
          track: null,
          type: "gain-line",
        },
      ]);
      expect(view.state).toMatchObject({
        editing: null,
        selection: [10, 30],
        value: 0,
      });
    } finally {
      view.unmount();
    }
  });

  it("drags it on, drawn as it goes, in either half of the row", async () => {
    const { asked, drag, part, view } = make();
    try {
      const release = await drag([
        [60, 12],
        [70, 18],
        [80, 24],
      ]);
      expect(view.state).toMatchObject({
        dragging: true,
        edit: { points: [[40, -12]] },
        editing: "gain-line",
      });
      expect(part("control").dataset.gain).toBe("point");
      expect(part("gain-label").textContent).toBe("-12 dB");
      expect(asked).toHaveLength(0);
      release();
      expect(asked).toHaveLength(1);
      // Under the middle, down is louder.
      const again = await drag([
        [80, 72],
        [80, 80],
      ]);
      again();
      expect(asked[1]?.points).toEqual([[40, -4]]);
    } finally {
      view.unmount();
    }
  });

  it("goes onto 0 dB and a cue, finely with mod, and one way with Shift", async () => {
    const gainLine = [[40, -10]] as const;
    const { asked, drag, view } = make({ cues: [60], gainLine });
    try {
      (
        await drag([
          [80, 22],
          [100, 16],
          [122, 13],
        ])
      )();
      expect(asked.at(-1)?.points).toEqual([[60, 0]]);
      (
        await drag(
          [
            [120, 12],
            [121, 30],
            [124, 32],
          ],
          { shiftKey: true }
        )
      )();
      expect(asked.at(-1)?.points).toEqual([[60, -20]]);
      (
        await drag(
          [
            [120, 32],
            [120, 36],
            [120, 40],
          ],
          { ctrlKey: true }
        )
      )();
      expect(asked.at(-1)?.points).toEqual([[60, -22]]);
    } finally {
      view.unmount();
    }
  });

  it("on a point let go where it was, or taken by Escape, asks nothing", async () => {
    const { asked, drag, view } = make({ gainLine: [[40, 0]] });
    try {
      (await drag([[80, 12]]))();
      const release = await drag([
        [80, 12],
        [80, 30],
      ]);
      document
        .querySelector('[data-slot="waveform-input"]')
        ?.dispatchEvent(
          new KeyboardEvent("keydown", { bubbles: true, key: "Escape" })
        );
      expect(view.state).toMatchObject({ edit: null, editing: null });
      release();
      expect(asked).toHaveLength(0);
    } finally {
      view.unmount();
    }
  });

  it("twice takes the point off", () => {
    const { asked, click, view } = make({ gainLine: [[40, 0]] });
    try {
      click([80, 12], 2);
      expect(asked.at(-1)?.points).toEqual([]);
      expect(view.state.selection).toBeNull();
    } finally {
      view.unmount();
    }
  });

  it("is not there with no line, or off it, or with Shift", async () => {
    const none = make({ gainLine: undefined });
    try {
      expect(none.part("gain-line").hidden).toBe(true);
      (await none.drag([[60, 12]]))();
      expect(none.asked).toHaveLength(0);
      expect(none.view.state.value).toBe(30);
    } finally {
      none.view.unmount();
    }
    const { asked, drag, part, send, view } = make();
    try {
      (await drag([[60, 40]]))();
      expect(asked).toHaveLength(0);
      expect(view.state.value).toBe(30);
      send("pointermove", [100, 14], { buttons: 0 });
      expect(part("control").dataset.gain).toBe("line");
      send("pointermove", [100, 14], { buttons: 0, shiftKey: true });
      expect(part("control").dataset.gain).toBeUndefined();
    } finally {
      view.unmount();
    }
  });
});

describe("the gain line from the keys", () => {
  it("goes from point to point, gives gains, moves, adds and takes off", () => {
    const { asked, key, said, view } = make({
      defaultValue: 60,
      gainLine: LINE,
      step: 2,
    });
    try {
      view.api.pointLine(true);
      expect(said()).toBe("0 dB at 0:20.00, point 1 of 2");
      key("ArrowRight");
      key("ArrowUp");
      key("ArrowUp", { shiftKey: true });
      key("ArrowRight", { shiftKey: true });
      expect(said()).toBe("-10.9 dB at 0:42.00, point 2 of 2");
      expect(asked).toHaveLength(0);
      key("Enter");
      expect(asked.at(-1)?.points).toEqual([
        [20, 0],
        [42, -10.9],
      ]);
      key("Enter");
      expect(asked.at(-1)?.points).toHaveLength(3);
      expect(said()).toBe("-10.9 dB at 1:00.00, point 3 of 3");
      key("Delete");
      expect(asked.at(-1)?.points).toHaveLength(2);
      key("ArrowDown");
      view.api.pointLine(false);
      expect(asked).toHaveLength(3);
      // What was asked is drawn still.
      expect(view.state.edit).toMatchObject({ points: [{}, {}] });
    } finally {
      view.unmount();
    }
  });
});

it("asked as it was, waits for no samples", async () => {
  const { view } = make({ gainLine: LINE });
  try {
    view.api.setGainLine(LINE);
    await frame();
    expect(view.state.edit).toBeNull();
  } finally {
    view.unmount();
  }
});

describe("an agent", () => {
  it("reads the line, and sets it whole or by its points", async () => {
    const { asked, view } = make({ gainLine: LINE });
    try {
      await frame();
      const agent = createAgent();
      const act = (action: string, ...args: unknown[]) =>
        agent.act({ steps: [{ action, args, ref: "Take" }] });
      expect(agent.snapshot()).toContainEqual(
        expect.objectContaining({ gainLine: LINE, label: "Take" })
      );
      expect((await act("putGainPoint", 30, -3)).ok).toBe(true);
      expect(asked.at(-1)?.points).toEqual([
        [20, 0],
        [30, -3],
        [40, -12],
      ]);
      await act("putGainPoint", 30, -4);
      await act("removeGainPoint", 20);
      expect(asked.at(-1)?.points).toEqual([
        [30, -4],
        [40, -12],
      ]);
      expect((await act("removeGainPoint", 20)).error?.message).toContain(
        "30, 40"
      );
      await act("setGainLine", []);
      expect(asked.at(-1)?.points).toEqual([]);
    } finally {
      view.unmount();
    }
  });
});

it("is the one of the track edited", async () => {
  const track = (name: string, gainLine: readonly WaveformGainPoint[]) => ({
    channels: [new Float32Array(10)],
    gainLine,
    name,
  });
  const { asked, view } = make({
    tracks: [track("Kick", []), track("Bass", LINE)],
  });
  try {
    expect(view.state.gainLine).toEqual([]);
    view.api.setTrack("Bass");
    expect(view.state.gainLine).toEqual(LINE);
    view.api.removeGainPoint(40);
    await frame();
    expect(asked.at(-1)).toMatchObject({ points: [[20, 0]], track: "Bass" });
  } finally {
    view.unmount();
  }
});
