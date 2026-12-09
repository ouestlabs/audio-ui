import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import { waveform } from "@/registry/primitives/waveform/core.ts";
import type { WaveformEdit } from "@/registry/primitives/waveform/edits.ts";

const markup = `<root aria-label="Take"><control><wave/><selection>
  <move><move-input aria-label="Move"/></move>
  <fade-in><fade-in-input aria-label="Fade in"/></fade-in>
</selection><edit/><input aria-label="Position"/></control></root>`;

const samples = () => new Float32Array(1000);
/** A pointer's moves are heard once a frame. */
const frame = () => new Promise((resolve) => setTimeout(resolve, 30));

/** An editor of 100 seconds over 200 px, with 20 to 40 selected. */
function make(options: Record<string, unknown> = {}) {
  const asked: WaveformEdit[] = [];
  const view = mount(
    waveform,
    {
      channels: [samples()],
      defaultSelection: [20, 40],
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
  const control = part("control");
  control.getBoundingClientRect = () => new DOMRect(0, 0, 200, 96);
  const send = (type: string, clientX: number, init = {}) =>
    control.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        buttons: type === "pointerup" ? 0 : 1,
        cancelable: true,
        clientX,
        clientY: 50,
        pointerId: 1,
        pointerType: "mouse",
        ...init,
      })
    );
  /** Presses at the first place, and goes through the others. */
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
  const key = (slot: string, name: string, init = {}, type = "keydown") =>
    part(slot).dispatchEvent(
      new KeyboardEvent(type, {
        bubbles: true,
        cancelable: true,
        key: name,
        ...init,
      })
    );
  return { asked, drag, key, part, send, view };
}

const moved = (to: number, way = {}) => ({
  copy: false,
  over: false,
  range: [20, 40],
  to,
  track: null,
  type: "move",
  ...way,
});

describe("what is selected, dragged", () => {
  it("is drawn where it would go, and asked once let go", async () => {
    const { asked, drag, part, view } = make();
    try {
      const release = await drag([60, 80, 120]);
      expect(view.state).toMatchObject({
        dragging: true,
        edit: moved(50),
        editing: "move",
        selection: [20, 40],
      });
      expect(asked).toStrictEqual([]);
      expect(part("selection").style.left).toBe("50%");
      expect(part("fade-in").hidden).toBe(true);
      expect(part("edit").textContent).toBe("Insert at 0:50.00");
      expect(part("control").dataset.grab).toBe("move");
      release();
      expect(asked).toEqual([moved(50)] as never);
      // It is the same sound still, with the caret at its start.
      expect(view.state).toMatchObject({
        dragging: false,
        editing: null,
        selection: [50, 70],
        value: 50,
      });
      expect(part("selection").style.left).toBe("50%");
    } finally {
      view.unmount();
    }
  });

  it("only clicked, gives way to the caret", async () => {
    const { asked, drag, view } = make();
    try {
      const release = await drag([60, 61]);
      expect(view.state).toMatchObject({ editing: null, selection: [20, 40] });
      release();
      expect(view.state).toMatchObject({ selection: null, value: 30 });
      expect(asked).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("put back where it was, asks nothing and stays selected", async () => {
    const { asked, drag, view } = make();
    try {
      const release = await drag([60, 100, 63]);
      release();
      expect(asked).toStrictEqual([]);
      expect(view.state).toMatchObject({
        edit: null,
        editing: null,
        selection: [20, 40],
      });
    } finally {
      view.unmount();
    }
  });

  it("changes its way with the keys, the pointer still", async () => {
    const { asked, drag, key, part, view } = make();
    try {
      const release = await drag([60, 80, 120]);
      key("control", "Alt", { altKey: true });
      expect(view.state.edit).toMatchObject({ copy: true, over: false });
      expect(part("control").dataset.grab).toBe("copy");
      key("control", "Control", { altKey: true, ctrlKey: true });
      expect(view.state.edit).toMatchObject({ copy: true, over: true });
      expect(part("edit").textContent).toBe("Overwrite with a copy at 0:50.00");
      key("control", "Alt", { ctrlKey: true }, "keyup");
      expect(view.state.edit).toMatchObject({ copy: false, over: true });
      expect(view.state.aim).toBeNull();
      release();
      expect(asked).toEqual([moved(50, { over: true })] as never);
    } finally {
      view.unmount();
    }
  });

  it("goes in at a cue within reach, which is lit", async () => {
    const { drag, view } = make({ cues: [70] });
    try {
      const release = await drag([60, 80, 121]);
      expect(view.state).toMatchObject({ edit: moved(50), lit: 70 });
      release();
      expect(view.state.lit).toBeNull();
    } finally {
      view.unmount();
    }
  });

  it("is put back by Escape, still selected, and let go asks nothing", async () => {
    const { asked, drag, key, view } = make();
    try {
      const release = await drag([60, 80, 120]);
      key("input", "Escape");
      key("input", "Escape", {}, "keyup");
      expect(view.state).toMatchObject({
        dragging: false,
        edit: null,
        selection: [20, 40],
      });
      release();
      expect(asked).toStrictEqual([]);
      expect(view.state).toMatchObject({ selection: [20, 40] });
    } finally {
      view.unmount();
    }
  });

  it("goes back when the app refuses it", async () => {
    const { drag, view } = make({
      onEdit: (_edit: WaveformEdit, details: { cancel: () => void }) =>
        details.cancel(),
    });
    try {
      const release = await drag([60, 80, 120]);
      release();
      expect(view.state).toMatchObject({ edit: null, selection: [20, 40] });
    } finally {
      view.unmount();
    }
  });

  it("is drawn anew with nothing editable, and summed with Shift", async () => {
    const plain = make({ editable: false });
    try {
      const release = await plain.drag([60, 80, 120]);
      release();
      await frame();
      expect(plain.view.state.selection).toEqual([30, 60]);
    } finally {
      plain.view.unmount();
    }
    const { asked, drag, view } = make();
    try {
      const release = await drag([60], { shiftKey: true });
      release();
      expect(view.state.selection).toEqual([20, 30]);
      expect(asked).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("says what a press would carry before it", () => {
    const { key, part, send, view } = make();
    try {
      send("pointermove", 60, { buttons: 0 });
      expect(part("control").dataset.grab).toBe("move");
      key("control", "Alt", { altKey: true });
      expect(part("control").dataset.grab).toBe("copy");
      expect(part("control").dataset.press).toBeUndefined();
      key("control", "Shift", { shiftKey: true });
      expect(part("control").dataset.grab).toBeUndefined();
      expect(part("control").dataset.press).toBe("extend");
      send("pointermove", 120, { buttons: 0 });
      expect(part("control").dataset.grab).toBeUndefined();
    } finally {
      view.unmount();
    }
  });
});

describe("what is selected, moved from the keys", () => {
  it("is drawn by the arrows, its way taken by Space, and asked by Enter", () => {
    const { asked, key, part, view } = make({ step: 5 });
    try {
      const said = () => part("move-input").getAttribute("aria-valuetext");
      expect(said()).toBe("Insert");
      key("move-input", "ArrowRight");
      expect(view.state).toMatchObject({ edit: moved(25), editing: "move" });
      key("move-input", " ");
      key("move-input", " ");
      expect(said()).toBe("Insert a copy at 0:25.00");
      key("move-input", "Enter");
      expect(asked).toEqual([moved(25, { copy: true })] as never);
      expect(said()).toBe("Insert");
      key("move-input", "End");
      key("move-input", "Escape");
      expect(view.state).toMatchObject({ selection: [25, 45] });
      expect(asked).toHaveLength(1);
    } finally {
      view.unmount();
    }
  });
});

describe("an agent", () => {
  it("moves what is selected, each way, and is told why it can't", async () => {
    const { asked, view } = make();
    try {
      await frame();
      const agent = createAgent();
      const act = (...args: unknown[]) =>
        agent.act({ steps: [{ action: "move", args, ref: "Take" }] });
      expect((await act(50)).ok).toBe(true);
      expect(view.state.selection).toEqual([50, 70]);
      expect((await act(10, { copy: true, over: true })).ok).toBe(true);
      expect(asked.at(-1)).toMatchObject({
        copy: true,
        over: true,
        range: [50, 70],
        to: 10,
      });
      expect((await act(10)).error?.message).toContain("already");
      await agent.act({ steps: [{ action: "clearSelection", ref: "Take" }] });
      expect((await act(10)).error?.message).toContain("select a stretch");
    } finally {
      view.unmount();
    }
  });
});
