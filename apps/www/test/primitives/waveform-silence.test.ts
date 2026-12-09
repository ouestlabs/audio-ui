import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import { waveform } from "@/registry/primitives/waveform/core.ts";
import {
  describeEdit,
  overAll,
  piecesOf,
  rampsOf,
  type WaveformEdit,
} from "@/registry/primitives/waveform/edits.ts";
import { markersAfter } from "@/registry/primitives/waveform/markers.ts";

const markup = `<root aria-label="Take"><control><wave/><selection>
  <gain><gain-input aria-label="Level"/></gain>
</selection><edit/><input aria-label="Position"/></control></root>`;

const frame = () => new Promise((resolve) => setTimeout(resolve, 30));

/** 100 seconds over 200 px, the caret at 30. */
function make(options: Record<string, unknown> = {}) {
  const asked: WaveformEdit[] = [];
  const view = mount(
    waveform,
    {
      channels: [new Float32Array(1000)],
      defaultValue: 30,
      duration: 100,
      editable: true,
      largeStep: 5,
      onEdit: (edit: WaveformEdit) => {
        asked.push(edit);
      },
      selectable: true,
      step: 1,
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
  const drag = async (places: readonly number[], init = {}) => {
    const send = (type: string, clientX: number) =>
      control.dispatchEvent(
        new PointerEvent(type, {
          altKey: true,
          bubbles: true,
          button: 0,
          buttons: type === "pointerup" ? 0 : 1,
          cancelable: true,
          clientX,
          clientY: 50,
          isPrimary: true,
          pointerId: 1,
          pointerType: "mouse",
          ...init,
        })
      );
    const [first = 0, ...rest] = places;
    send("pointerdown", first);
    for (const place of rest) {
      send("pointermove", place);
      // biome-ignore lint/performance/noAwaitInLoops: one frame after another
      await frame();
    }
    return () => send("pointerup", places.at(-1) ?? first);
  };
  const key = (name: string, init = {}) =>
    part("input").dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        key: name,
        ...init,
      })
    );
  return { asked, drag, key, part, view };
}

const silence = (to: number, at = 30): WaveformEdit => ({
  mode: "trim",
  range: [at, at],
  to,
  track: null,
  type: "length",
});

describe("silence opened at a caret", () => {
  it("is pulled from its line with Alt, and none when it is only pressed", async () => {
    const { asked, drag, view } = make();
    const lift = await drag([60, 70, 100]);
    expect(view.state.editing).toBe("length");
    expect(view.state.edit).toEqual(silence(50));
    lift();
    expect(asked).toEqual([silence(50)]);
    expect(view.state.selection).toBeNull();
    (await drag([60]))();
    expect(asked).toHaveLength(1);
    view.unmount();
  });

  it("opens at another caret, which becomes the active one, and goes back to nothing", async () => {
    const { asked, drag, view } = make({
      defaultSelections: [
        [80, 80],
        [30, 30],
      ],
    });
    const lift = await drag([160, 170, 180]);
    expect(view.state.edit).toEqual(silence(90, 80));
    lift();
    expect(asked).toHaveLength(1);
    view.unmount();
  });

  it("is opened by the keys", () => {
    const { asked, key, view } = make();
    key("i");
    key("ArrowRight");
    key("ArrowRight", { shiftKey: true });
    key("ArrowLeft");
    key("Enter");
    expect(asked).toEqual([silence(40)]);
    key("i");
    key("Escape");
    expect(asked).toHaveLength(1);
    expect(view.state.editing).toBeNull();
    view.unmount();
  });

  it("is put in by an agent", async () => {
    const { asked, view } = make();
    const agent = createAgent();
    const result = await agent.act({
      steps: [{ action: "insertSilence", args: [2], ref: "Take" }],
    });
    expect(result.ok).toBe(true);
    expect(asked).toEqual([silence(32)]);
    view.unmount();
  });

  it("is drawn flat, with what is after it later", () => {
    const edit = silence(50);
    expect(piecesOf(edit, 100)).toEqual([
      { from: [0, 30], gain: 1, to: 0 },
      { from: [0, 100], gain: 0, length: 20, to: 30 },
      { from: [30, 100], gain: 1, to: 50 },
    ]);
    const marks = [
      { id: "a", time: 10 },
      { id: "b", time: 40 },
    ];
    expect(markersAfter(marks, edit, 100).map(({ time }) => time)).toEqual([
      10, 60,
    ]);
  });
});

describe("a level or a fade over several ranges", () => {
  const seconds = (length: number) => `${length} s`;

  it("is the same in each, no longer than it", () => {
    const fade = overAll(
      { curve: "exp", edge: "out", range: [30, 40], track: null, type: "fade" },
      [[60, 65]]
    ) as WaveformEdit;
    expect(fade).toMatchObject({ also: [[60, 65]] });
    expect(rampsOf(fade, 100).map(({ range }) => range)).toEqual([
      [30, 40],
      [60, 65],
    ]);
    expect(describeEdit(fade, seconds)).toBe(
      "Fade out 10 s, exponential, 2 ranges"
    );
    const level = overAll(
      { db: 20, range: [50, 60], track: null, type: "gain" },
      [[10, 20]]
    ) as WaveformEdit;
    expect(
      piecesOf(level, 100).map(({ from, gain }) => [...from, gain])
    ).toEqual([
      [0, 10, 1],
      [10, 20, 10],
      [20, 50, 1],
      [50, 60, 10],
      [60, 100, 1],
    ]);
  });

  it("is asked once for all that is selected", async () => {
    const { asked, view } = make({
      defaultSelections: [
        [60, 70],
        [5, 5],
        [20, 40],
      ],
    });
    const agent = createAgent();
    await agent.act({
      steps: [
        { action: "gain", args: [-3], ref: "Take" },
        { action: "fade", args: ["in", 15], ref: "Take" },
      ],
    });
    expect(asked).toMatchObject([
      { also: [[60, 70]], db: -3, range: [20, 40], type: "gain" },
      { also: [[60, 70]], edge: "in", range: [20, 35], type: "fade" },
    ]);
    view.unmount();
  });
});
