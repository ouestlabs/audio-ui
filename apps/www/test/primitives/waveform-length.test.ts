import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import { waveform } from "@/registry/primitives/waveform/core.ts";
import {
  describeEdit,
  piecesOf,
  timeAfter,
  type WaveformEdit,
} from "@/registry/primitives/waveform/edits.ts";
import {
  lengthenedTo,
  nextLengthMode,
} from "@/registry/primitives/waveform/length.ts";

const RANGE = [20, 40] as const;

describe("a range's length", () => {
  it("is trimmed no further back than its start, and stretched or sped within a quarter and four times", () => {
    expect(lengthenedTo(RANGE, 10, "trim", null)?.to).toBe(20);
    expect(lengthenedTo(RANGE, 90, "trim", null)?.to).toBe(90);
    expect(lengthenedTo(RANGE, 10, "stretch", null)?.to).toBe(25);
    expect(lengthenedTo(RANGE, 200, "speed", null)?.to).toBe(100);
    expect(lengthenedTo(RANGE, 40, "stretch", null)).toBeNull();
    expect(nextLengthMode("stretch")).toBe("speed");
    expect(nextLengthMode("trim")).toBe("stretch");
  });

  it("is drawn with what follows sooner or later, and said", () => {
    const words = (edit: WaveformEdit | null) =>
      edit && describeEdit(edit, (length) => `${length}s`);
    const back = lengthenedTo(RANGE, 30, "trim", null);
    const out = lengthenedTo(RANGE, 50, "trim", null);
    const longer = lengthenedTo(RANGE, 50, "stretch", null);
    const faster = lengthenedTo(RANGE, 30, "speed", null);
    expect(back && piecesOf(back, 100)).toEqual([
      { from: [0, 30], gain: 1, to: 0 },
      { from: [40, 100], gain: 1, to: 30 },
    ]);
    expect(out && piecesOf(out, 100)).toEqual([
      { from: [0, 40], gain: 1, to: 0 },
      { from: [20, 40], gain: 0, length: 10, to: 40 },
      { from: [40, 100], gain: 1, to: 50 },
    ]);
    expect(longer && piecesOf(longer, 100)).toEqual([
      { from: [0, 20], gain: 1, to: 0 },
      { from: [20, 40], gain: 1, length: 30, to: 20 },
      { from: [40, 100], gain: 1, to: 50 },
    ]);
    expect([words(back), words(out), words(longer), words(faster)]).toEqual([
      "Trim 10s",
      "Silence 10s",
      "Stretch ×1.50, 30s",
      "Speed ×2.00, 10s",
    ]);
    expect([10, 30, 60].map((time) => timeAfter(time, longer))).toEqual([
      10, 35, 70,
    ]);
    expect([25, 35, 60].map((time) => timeAfter(time, back))).toEqual([
      25, 30, 50,
    ]);
  });
});

const markup = `<root aria-label="Take"><control><wave/><selection>
  <selection-start><selection-start-input aria-label="Start"/></selection-start>
  <selection-end><selection-end-input aria-label="End"/></selection-end>
</selection><edit/><input aria-label="Position"/></control></root>`;

/** A pointer's moves are heard once a frame. */
const frame = () => new Promise((resolve) => setTimeout(resolve, 30));

/** An editor of 100 seconds over 200 px, with 20 to 40 selected. */
function make(options: Record<string, unknown> = {}) {
  const asked: WaveformEdit[] = [];
  const modes: string[] = [];
  const view = mount(
    waveform,
    {
      channels: [new Float32Array(1000)],
      defaultSelection: RANGE,
      duration: 100,
      editable: true,
      onEdit: (edit: WaveformEdit) => {
        asked.push(edit);
      },
      onLengthModeChange: (mode: string) => {
        modes.push(mode);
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
  part("control").getBoundingClientRect = () => new DOMRect(0, 0, 200, 96);
  const end = part("selection-end");
  const send = (type: string, clientX: number, init = {}) =>
    end.dispatchEvent(
      new PointerEvent(type, {
        altKey: true,
        bubbles: true,
        button: 0,
        buttons: type === "pointerup" ? 0 : 1,
        cancelable: true,
        clientX,
        clientY: 40,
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
  const key = (name: string, init = {}) =>
    part("selection-end-input").dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        key: name,
        ...init,
      })
    );
  return { asked, drag, key, modes, part, view };
}

describe("Alt at the end of the selection", () => {
  it("stretches it, drawn as it goes, asks it once, and selects what it became", async () => {
    const { asked, drag, part, view } = make();
    try {
      const release = await drag([80, 90, 100]);
      expect(view.state).toMatchObject({
        dragging: true,
        edit: { mode: "stretch", to: 50 },
        editing: "length",
        selection: [20, 40],
      });
      expect(part("edit-label").textContent).toBe("Stretch ×1.50, 0:30.00");
      expect(asked).toHaveLength(0);
      release();
      expect(asked).toEqual([
        {
          mode: "stretch",
          range: [20, 40],
          to: 50,
          track: null,
          type: "length",
        },
      ]);
      expect(view.state).toMatchObject({ editing: null, selection: [20, 50] });
    } finally {
      view.unmount();
    }
  });

  it("only clicked, takes the next way, for one being made too", async () => {
    const { asked, drag, key, modes, view } = make();
    try {
      (await drag([80]))();
      expect(modes).toEqual(["speed"]);
      expect(view.state.lengthMode).toBe("speed");
      expect(asked).toHaveLength(0);
      view.part("selection-end-input")?.focus();
      key("ArrowLeft", { altKey: true, shiftKey: true });
      expect(view.state.edit).toMatchObject({ mode: "speed", to: 30 });
      key(" ", { altKey: true });
      expect(view.state.edit).toMatchObject({ mode: "trim", to: 30 });
      key("Enter");
      expect(asked.at(-1)).toMatchObject({ mode: "trim", to: 30 });
      expect(view.state.selection).toEqual([20, 30]);
    } finally {
      view.unmount();
    }
  });

  it("is dropped by Escape and the focus leaving, and resizes without Alt", async () => {
    const { asked, drag, key, part, view } = make();
    try {
      part("selection-end-input").focus();
      key("ArrowRight", { altKey: true });
      key("Escape");
      expect(view.state).toMatchObject({ edit: null, editing: null });
      key("ArrowRight", { altKey: true });
      part("input").focus();
      expect(view.state.editing).toBeNull();
      const plain = await drag([80, 100], { altKey: false });
      plain();
      await frame();
      expect(asked).toHaveLength(0);
      expect(view.state.selection).toEqual([20, 50]);
    } finally {
      view.unmount();
    }
  });
});

it("is asked by an agent, in a way it names, within what a way can do", async () => {
  const { asked, view } = make();
  try {
    const agent = createAgent();
    const act = (action: string, ...args: unknown[]) =>
      agent.act({ steps: [{ action, args, ref: "Take" }] });
    expect(agent.snapshot()).toContainEqual(
      expect.objectContaining({ label: "Take", lengthMode: "stretch" })
    );
    expect((await act("resize", 30, "speed")).ok).toBe(true);
    expect(asked.at(-1)).toMatchObject({ mode: "speed", to: 50 });
    expect((await act("resize", 200)).error?.message).toContain("2:00.00");
    expect((await act("setLengthMode", "trim")).ok).toBe(true);
    expect(view.state.lengthMode).toBe("trim");
  } finally {
    view.unmount();
  }
});
