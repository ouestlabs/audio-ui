import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import { waveform } from "@/registry/primitives/waveform/core.ts";
import type {
  WaveformEdit,
  WaveformEditHandle,
} from "@/registry/primitives/waveform/edits.ts";

const markup = `<root aria-label="Take"><control><wave/><selection>
  <fade-in><fade-in-input aria-label="Fade in"/></fade-in>
  <gain><gain-input aria-label="Level"/></gain>
  <fade-out><fade-out-input aria-label="Fade out"/></fade-out>
</selection><edit/><input aria-label="Position"/></control></root>`;

const samples = () => new Float32Array(1000);
/** A pointer's moves are heard once a frame. */
const frame = () => new Promise((resolve) => setTimeout(resolve, 30));

/** An editor of 100 seconds over 200 px, 96 px high, with 20 to 40 selected. */
function make(options: Record<string, unknown> = {}) {
  const asked: { edit: WaveformEdit; reason: string }[] = [];
  const view = mount(
    waveform,
    {
      channels: [samples()],
      defaultSelection: [20, 40],
      duration: 100,
      editable: true,
      onEdit: (edit: WaveformEdit, { reason }: { reason: string }) => {
        asked.push({ edit, reason });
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
  const send = (
    target: EventTarget,
    type: string,
    [clientX, clientY]: readonly [number, number],
    init = {}
  ) =>
    target.dispatchEvent(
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
  /** Takes a handle through `places` and holds it there. */
  const take = async (
    handle: WaveformEditHandle,
    ...places: (readonly [number, number])[]
  ) => {
    const [first = [0, 0] as const, ...rest] = places;
    send(part(handle), "pointerdown", first);
    for (const place of rest) {
      send(part(handle), "pointermove", place);
      // biome-ignore lint/performance/noAwaitInLoops: one frame after another
      await frame();
    }
    return () => send(part(handle), "pointerup", places.at(-1) ?? first);
  };
  const key = (handle: WaveformEditHandle, name: string, init = {}) =>
    part(`${handle}-input`).dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        key: name,
        ...init,
      })
    );
  return { asked, key, part, take, view };
}

describe("a corner of the selection", () => {
  it("drawn inward asks a fade from its edge, drawn until the samples come", async () => {
    const { asked, part, take, view } = make();
    try {
      const release = await take("fade-in", [44, 5], [50, 5], [54, 5]);
      expect(view.state).toMatchObject({
        dragging: true,
        edit: { range: [20, 25], type: "fade" },
        editing: "fade-in",
        selection: [20, 40],
      });
      expect(asked).toStrictEqual([]);
      expect(part("fade-in").style.left).toBe("25%");
      expect(part("edit").textContent).toBe("Fade in 0:05.00, linear");
      release();
      expect(asked).toStrictEqual([
        {
          edit: {
            curve: "linear",
            edge: "in",
            range: [20, 25],
            track: null,
            type: "fade",
          },
          reason: "drag",
        },
      ]);
      expect(view.state).toMatchObject({ dragging: false, editing: null });
      expect(view.state.edit).not.toBeNull();
      expect(part("fade-in").style.left).toBe("0%");
    } finally {
      view.unmount();
    }
  });

  it("drawn outward asks a crossfade, and the selection goes back with its sound", async () => {
    const { asked, part, take, view } = make();
    try {
      const release = await take("fade-in", [44, 5], [36, 5], [32, 5]);
      expect(view.state.edit).toMatchObject({
        range: [14, 20],
        type: "crossfade",
      });
      expect(Number.parseFloat(part("selection").style.left)).toBeCloseTo(14);
      // All that goes with its sound is drawn where it will be.
      expect(Number.parseFloat(part("fade-out").style.left)).toBeCloseTo(100);
      expect(part("gain").hidden).toBe(true);
      release();
      expect(asked[0]?.edit).toMatchObject({ edge: "in", type: "crossfade" });
      expect(view.state).toMatchObject({ selection: [14, 34], value: 14 });
      const after = await take("fade-out", [60, 5], [80, 5]);
      after();
      expect(asked[1]?.edit).toMatchObject({
        edge: "out",
        range: [34, 44],
        type: "crossfade",
      });
      expect(view.state.selection).toStrictEqual([14, 34]);
    } finally {
      view.unmount();
    }
  });

  it("goes onto a cue, and back on its edge asks nothing", async () => {
    const { asked, take, view } = make({ cues: [30] });
    try {
      // 2 px off the cue at 60 px.
      const release = await take("fade-in", [40, 5], [62, 5]);
      expect(view.state).toMatchObject({ edit: { range: [20, 30] }, lit: 30 });
      release();
      expect(view.state.lit).toBeNull();
      const back = await take("fade-in", [40, 5], [70, 5], [41, 5]);
      expect(view.state.edit).toBeNull();
      back();
      expect(asked).toHaveLength(1);
      expect(view.state.editing).toBeNull();
    } finally {
      view.unmount();
    }
  });

  it("only clicked takes the next curve, which its fade has", async () => {
    const { asked, part, take, view } = make();
    try {
      const before = part("fade-in").querySelector("path")?.getAttribute("d");
      (await take("fade-in", [44, 5]))();
      expect(view.state.fadeCurve).toBe("exp");
      expect(part("fade-in").querySelector("path")?.getAttribute("d")).not.toBe(
        before
      );
      expect(asked).toStrictEqual([]);
      (await take("fade-out", [76, 5], [56, 5]))();
      expect(asked[0]?.edit).toMatchObject({
        curve: "exp",
        edge: "out",
        type: "fade",
      });
      expect(asked[0]?.edit.range[0]).toBeCloseTo(30);
    } finally {
      view.unmount();
    }
  });

  it("is let go by Escape during a drag", async () => {
    const { asked, key, take, view } = make();
    try {
      const release = await take("fade-in", [44, 5], [54, 5]);
      key("fade-in", "Escape");
      expect(view.state).toMatchObject({
        dragging: false,
        edit: null,
        editing: null,
        selection: [20, 40],
      });
      release();
      expect(asked).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("is put back when the app refuses", async () => {
    const { take, view } = make({
      onEdit: (_edit: WaveformEdit, details: { cancel: () => void }) =>
        details.cancel(),
    });
    try {
      (await take("fade-in", [44, 5], [34, 5]))();
      expect(view.state).toMatchObject({ edit: null, selection: [20, 40] });
    } finally {
      view.unmount();
    }
  });
});

describe("the pill of the selection", () => {
  it("sets its level by the height of a row, to a decibel, and finely with mod", async () => {
    const { asked, part, take, view } = make();
    try {
      // 96 px are 24 dB.
      const release = await take("gain", [60, 50], [60, 37]);
      expect(view.state.edit).toMatchObject({ db: 3, type: "gain" });
      expect(part("edit").textContent).toBe("+3 dB");
      release();
      expect(asked[0]?.edit).toStrictEqual({
        db: 3,
        range: [20, 40],
        track: null,
        type: "gain",
      });
      const far = await take("gain", [60, 50], [60, 900]);
      expect(view.state.edit).toMatchObject({ db: -24 });
      far();
      const none = await take("gain", [60, 50], [60, 37], [60, 50]);
      none();
      expect(asked).toHaveLength(2);
    } finally {
      view.unmount();
    }
  });
});

describe("the handles from the keyboard", () => {
  it("draw the edit with the arrows, and ask it with Enter", () => {
    const { asked, key, part, view } = make();
    try {
      key("fade-in", "ArrowRight");
      key("fade-in", "ArrowRight");
      expect(view.state.edit).toMatchObject({ range: [20, 22], type: "fade" });
      expect(part("fade-in-input").getAttribute("aria-valuetext")).toBe(
        "Fade in 0:02.00, linear"
      );
      key("fade-in", " ");
      expect(view.state.edit).toMatchObject({ curve: "exp", range: [20, 22] });
      expect(asked).toStrictEqual([]);
      key("fade-in", "Enter");
      expect(asked).toHaveLength(1);
      expect(asked[0]).toMatchObject({ reason: "keyboard" });
      key("gain", "ArrowDown");
      key("gain", "ArrowDown", { shiftKey: true });
      expect(view.state.edit).toMatchObject({ db: -1.1 });
      key("gain", "Enter");
      expect(asked).toHaveLength(2);
    } finally {
      view.unmount();
    }
  });

  it("drop it with Escape and when the focus leaves, then Escape clears the selection", () => {
    const { asked, key, part, view } = make();
    try {
      key("gain", "PageUp");
      expect(view.state.edit).toMatchObject({ db: 6 });
      part("gain-input").dispatchEvent(new FocusEvent("blur"));
      expect(view.state).toMatchObject({ edit: null, editing: null });
      key("fade-out", "ArrowRight");
      key("fade-out", "Escape");
      expect(view.state).toMatchObject({ edit: null, selection: [20, 40] });
      key("fade-out", "Escape");
      expect(view.state.selection).toBeNull();
      expect(part("fade-out").hidden).toBe(true);
      expect(asked).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("drop what was being made of a selection that moved", () => {
    const { key, view } = make();
    try {
      key("gain", "PageUp");
      view.api.setSelection([50, 60]);
      expect(view.state).toMatchObject({ edit: null, editing: null });
    } finally {
      view.unmount();
    }
  });
});

describe("an agent that edits", () => {
  it("asks the same edits, and reads the one on its way", async () => {
    const { asked, view } = make();
    const agent = createAgent();
    const act = (action: string, ...args: unknown[]) =>
      agent.act({ steps: [{ action, args, ref: "Take" }] });
    const entry = () =>
      agent.snapshot().find(({ label }) => label === "Take") as
        | Record<string, unknown>
        | undefined;
    try {
      expect((await act("fade", "in", 5, "cos")).ok).toBe(true);
      expect((await act("crossfade", "out", 3)).ok).toBe(true);
      expect((await act("gain", -6)).ok).toBe(true);
      expect((await act("setFadeCurve", "log")).ok).toBe(true);
      expect(asked.map(({ edit }) => edit)).toMatchObject([
        { curve: "cos", edge: "in", range: [20, 25], type: "fade" },
        { edge: "out", range: [40, 43], type: "crossfade" },
        { db: -6, range: [20, 40], type: "gain" },
      ]);
      expect(entry()).toMatchObject({
        edit: { db: -6, type: "gain" },
        fadeCurve: "log",
      });
    } finally {
      view.unmount();
    }
  });

  it("is told why it cannot", async () => {
    const { asked, view } = make();
    const agent = createAgent();
    const act = (action: string, ...args: unknown[]) =>
      agent.act({ steps: [{ action, args, ref: "Take" }] });
    try {
      expect((await act("gain", 0)).ok).toBe(false);
      expect((await act("fade", "up", 2)).ok).toBe(false);
      expect((await act("fade", "in", 2, "round")).ok).toBe(false);
      await act("clearSelection");
      expect((await act("fade", "in", 2)).ok).toBe(false);
      await act("setSelection", [1, 2]);
      expect(asked).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("does nothing on a waveform that is not editable", () => {
    const { part, view } = make({ editable: false });
    try {
      expect(() => view.api.gain(3)).toThrow("editable");
      expect(part("gain").hidden).toBe(true);
    } finally {
      view.unmount();
    }
  });

  it("edits the track it is in", () => {
    const { asked, view } = make({
      channels: undefined,
      tracks: [
        { channels: [samples()], name: "Chime" },
        { channels: [samples()], name: "Pan" },
      ],
    });
    try {
      view.api.setTrack("Pan");
      view.api.setSelection([10, 20]);
      view.api.gain(3);
      expect(asked[0]?.edit).toMatchObject({ range: [10, 20], track: "Pan" });
    } finally {
      view.unmount();
    }
  });
});
