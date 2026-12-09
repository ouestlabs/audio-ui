import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import { pieceShown } from "@/registry/lib/webgl/editor/wave.ts";
import { waveform } from "@/registry/primitives/waveform/core.ts";
import {
  piecesOf,
  type WaveformEdit,
} from "@/registry/primitives/waveform/edits.ts";
import {
  cuesAfter,
  movableCues,
  roomOf,
  warpedTo,
} from "@/registry/primitives/waveform/warp.ts";

const CUES = [0, 20, 40, 40.02, 70, 100];

/** The cue at 40 taken to `to`. */
const taken = (to: number) => {
  const cues = movableCues(CUES, 100);
  return warpedTo(roomOf(40, cues, 100), to, null);
};

describe("a cue moved", () => {
  it("is none of the sound's ends, and one hit found twice is one", () => {
    expect(movableCues(CUES, 100)).toEqual([20, 40, 70]);
    expect(movableCues([], 100)).toEqual([]);
  });

  it("goes between the cues beside it, or the sound's ends", () => {
    expect(taken(45)).toEqual({
      from: 40,
      pins: [20, 70],
      range: [20, 70],
      to: 45,
      track: null,
      type: "warp",
    });
    expect(taken(5)?.to).toBe(20.01);
    expect(taken(99)?.to).toBe(69.99);
    expect(taken(40)).toBeNull();
    expect(roomOf(20, [20], 100)).toEqual({
      cue: 20,
      pins: [],
      range: [0, 100],
    });
  });

  it("takes along the hits that are the same one, the list kept", () => {
    const edit = taken(45);
    const now = edit && cuesAfter(CUES, edit);
    expect(now?.map((cue) => Number(cue.toFixed(6)))).toEqual([
      0, 20, 45, 45.02, 70, 100,
    ]);
    expect(edit && cuesAfter(CUES, edit)).toBe(now);
  });

  it("is drawn with the sound either side longer or shorter", () => {
    const edit = taken(60);
    const pieces = edit ? piecesOf(edit, 100) : [];
    expect(pieces).toEqual([
      { from: [0, 20], gain: 1, to: 0 },
      { from: [20, 40], gain: 1, length: 40, to: 20 },
      { from: [40, 70], gain: 1, length: 10, to: 60 },
      { from: [70, 100], gain: 1, to: 70 },
    ]);
    // Cut by the window, it shows its own part of the sound.
    const [, longer] = pieces;
    expect(longer && pieceShown(longer, [40, 60], 100, 1)).toEqual({
      left: 0,
      range: [30, 40],
      width: 100,
    });
  });
});

const markup = `<root aria-label="Take"><control><wave/><edit/><cues/>
  <warp><warp-input aria-label="Cues"/></warp>
  <gain-line><gain-line-input aria-label="Gain line"/></gain-line>
  <input aria-label="Position"/></control></root>`;

/** A pointer's moves are heard once a frame. */
const frame = () => new Promise((resolve) => setTimeout(resolve, 30));

/** An editor of 100 seconds over 200 px: a cue is at twice its time. */
function make(options: Record<string, unknown> = {}) {
  const asked: WaveformEdit[] = [];
  const view = mount(
    waveform,
    {
      channels: [new Float32Array(1000)],
      cues: CUES,
      duration: 100,
      editable: true,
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
  const lines = () =>
    [
      ...document.querySelectorAll<HTMLElement>(
        '[data-slot="waveform-warp-line"]'
      ),
    ].map(({ style }) => style.left);
  const control = part("control");
  control.getBoundingClientRect = () => new DOMRect(0, 0, 200, 96);
  const send = (type: string, clientX: number, init = {}) =>
    control.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        buttons: type === "pointerdown" || type === "pointermove" ? 1 : 0,
        cancelable: true,
        clientX,
        clientY: 80,
        ctrlKey: true,
        pointerId: 1,
        pointerType: "mouse",
        ...init,
      })
    );
  const drag = async (places: readonly number[], init = {}) => {
    const [first = 0, ...rest] = places;
    send("pointerdown", first, init);
    for (const place of rest) {
      send("pointermove", place, init);
      // biome-ignore lint/performance/noAwaitInLoops: one frame after another
      await frame();
    }
    return () => send("pointerup", places.at(-1) ?? first, init);
  };
  const key = (name: string, init = {}, slot = "warp-input") =>
    part(slot).dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        key: name,
        ...init,
      })
    );
  const said = () => part("warp-input").getAttribute("aria-valuetext");
  return { asked, drag, key, lines, part, said, send, view };
}

describe("a press on a cue with mod held", () => {
  it("says it takes it before it does", () => {
    const { part, send, view } = make({ gainLine: [] });
    try {
      send("pointermove", 82, { buttons: 0 });
      expect(view.state.cueUnder).toBe(40);
      expect(part("control").dataset.cue).toBe("");
      send("pointermove", 100, { buttons: 0 });
      expect(view.state.cueUnder).toBeNull();
      send("pointermove", 82, { buttons: 0, ctrlKey: false });
      expect(part("control").dataset.cue).toBeUndefined();
      // The ends of the sound stay.
      send("pointermove", 1, { buttons: 0 });
      expect(view.state.cueUnder).toBeNull();
    } finally {
      view.unmount();
    }
  });

  it("drags it from where it was taken, drawn as it goes, and asks it once", async () => {
    const { asked, drag, lines, part, view } = make({
      defaultSelection: [75, 90],
    });
    try {
      const release = await drag([82, 92, 102]);
      expect(view.state).toMatchObject({
        aim: null,
        dragging: true,
        edit: { from: 40, to: 50 },
        editing: "cue",
        lit: 50,
      });
      expect(lines()).toEqual(["20%", "70%", "50%"]);
      expect(part("edit-label").textContent).toBe("Cue to 0:50.00");
      expect(part("control").dataset.cue).toBe("");
      expect(asked).toHaveLength(0);
      release();
      expect(asked).toEqual([
        {
          from: 40,
          pins: [20, 70],
          range: [20, 70],
          to: 50,
          track: null,
          type: "warp",
        },
      ]);
      expect(view.state).toMatchObject({
        cue: null,
        dragging: false,
        editing: null,
        selection: [75, 90],
      });
      expect(lines()).toEqual([]);
      // Asked, it is there already.
      const again = await drag([100, 110]);
      again();
      expect(asked.at(-1)).toMatchObject({ from: 50, to: 55 });
    } finally {
      view.unmount();
    }
  });

  it("puts the caret on it when it goes nowhere", async () => {
    const { asked, drag, view } = make();
    try {
      const release = await drag([82]);
      release();
      expect(asked).toHaveLength(0);
      expect(view.state).toMatchObject({ editing: null, value: 40 });
      const back = await drag([80, 100, 80]);
      back();
      expect(asked).toHaveLength(0);
      expect(view.state).toMatchObject({ cue: null, edit: null });
    } finally {
      view.unmount();
    }
  });

  it("is dropped by Escape, and asks nothing", async () => {
    const { asked, drag, key, lines, view } = make();
    try {
      const release = await drag([80, 100]);
      key("Escape", {}, "input");
      release();
      expect(asked).toHaveLength(0);
      expect(view.state).toMatchObject({ cue: null, edit: null });
      expect(lines()).toEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("carries what is selected instead, and draws with no edits to make", async () => {
    const inside = make({ defaultSelection: [30, 50] });
    try {
      const release = await inside.drag([80, 120]);
      release();
      expect(inside.asked.at(-1)).toMatchObject({ over: true, type: "move" });
    } finally {
      inside.view.unmount();
    }
    const read = make({ editable: false });
    try {
      const release = await read.drag([80, 120]);
      expect(read.view.state.editing).toBeNull();
      release();
      expect(read.asked).toHaveLength(0);
      expect(read.part("warp").hidden).toBe(true);
    } finally {
      read.view.unmount();
    }
  });
});

describe("the cues from the keys", () => {
  it("are gone through across, and one is moved and asked", () => {
    const { asked, key, lines, part, said, view } = make({ defaultValue: 35 });
    try {
      part("warp-input").focus();
      expect(said()).toBe("0:40.00, cue 2 of 3");
      key("ArrowLeft");
      expect(said()).toBe("0:20.00, cue 1 of 3");
      expect(lines()).toEqual(["20%"]);
      key("End");
      expect(said()).toBe("1:10.00, cue 3 of 3");
      key("ArrowLeft");
      key("ArrowRight", { shiftKey: true });
      key("ArrowUp");
      key("ArrowDown", { shiftKey: true });
      expect(said()).toBe("0:41.90, cue 2 of 3");
      expect(asked).toHaveLength(0);
      key("Enter");
      expect(asked).toHaveLength(1);
      expect(asked[0]).toMatchObject({ from: 40, pins: [20, 70] });
      // The keys stay on it.
      expect(said()).toBe("0:41.90, cue 2 of 3");
      key("ArrowUp");
      key("Escape");
      expect(said()).toBe("0:41.90, cue 2 of 3");
      key("ArrowUp");
      part("input").focus();
      expect(asked).toHaveLength(1);
      expect(view.state).toMatchObject({ cue: null, editing: null });
    } finally {
      view.unmount();
    }
  });
});

describe("an agent", () => {
  it("moves a cue, and is told where they are", async () => {
    const { asked, view } = make();
    try {
      const agent = createAgent();
      const act = (...args: unknown[]) =>
        agent.act({ steps: [{ action: "moveCue", args, ref: "Take" }] });
      expect((await act(40, 45)).ok).toBe(true);
      expect(asked).toHaveLength(1);
      expect(asked[0]).toMatchObject({ from: 40, to: 45, type: "warp" });
      expect((await act(40, 50)).error?.message).toContain("45");
      expect((await act(70, 70)).error?.message).toContain("45 and 100");
    } finally {
      view.unmount();
    }
  });

  it("moves those of the track edited, no further than its own end", async () => {
    const track = (name: string, length: number, cues: readonly number[]) => ({
      channels: [new Float32Array(length)],
      cues,
      name,
    });
    const { asked, view } = make({
      tracks: [track("Kick", 100, [10]), track("Bass", 50, [30])],
    });
    try {
      view.api.setTrack("Bass");
      view.api.moveCue(30, 90);
      await frame();
      expect(asked[0]).toMatchObject({
        pins: [],
        range: [0, 50],
        to: 49.99,
        track: "Bass",
      });
    } finally {
      view.unmount();
    }
  });
});
