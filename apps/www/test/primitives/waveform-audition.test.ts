import { describe, expect, it } from "bun:test";
import { mount } from "@ui-sdk/core/testing";
import { heardIn } from "@/registry/primitives/waveform/audition.ts";
import {
  type WaveformAudition,
  type WaveformEdit,
  waveform,
} from "@/registry/primitives/waveform/core.ts";

const markup = `<root aria-label="Take"><control><wave/><selection>
  <selection-end><selection-end-input aria-label="End"/></selection-end>
</selection><gain><gain-input aria-label="Gain"/></gain><edit/><input aria-label="Position"/></control></root>`;

/** A pointer's moves are heard once a frame. */
const frame = () => new Promise((resolve) => setTimeout(resolve, 30));

/** An editor of 100 seconds over 200 px by 96, with 20 to 40 selected. */
function make(options: Record<string, unknown> = {}) {
  const heard: (WaveformAudition | null)[] = [];
  const asked: WaveformEdit[] = [];
  const view = mount(
    waveform,
    {
      channels: [new Float32Array(1000)],
      cues: [30, 50, 70],
      defaultSelection: [20, 40],
      duration: 100,
      editable: true,
      onAudition: (next: WaveformAudition | null) => {
        heard.push(next);
      },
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
  part("control").getBoundingClientRect = () => new DOMRect(0, 0, 200, 96);
  const send = (
    slot: string,
    type: string,
    [clientX, clientY]: readonly [number, number],
    init = {}
  ) =>
    part(slot).dispatchEvent(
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
  return { asked, heard, part, send, view };
}

describe("an edit being made", () => {
  it("is heard where it changes the sound it makes", () => {
    const at = { range: [20, 40] as const, track: null };
    const where = (edit: WaveformEdit, point: number | null = null) =>
      heardIn(edit, 100, point);
    expect(where({ ...at, db: -3, type: "gain" })).toEqual({
      range: [20, 40],
      time: 20,
    });
    expect(
      where({ ...at, from: 30, pins: [20, 40], to: 34, type: "warp" })
    ).toEqual({ range: [20, 40], time: 34 });
    expect(where({ ...at, mode: "stretch", to: 60, type: "length" })).toEqual({
      range: [20, 60],
      time: 20,
    });
    expect(where({ ...at, mode: "trim", to: 30, type: "length" })).toEqual({
      range: [20, 90],
      time: 30,
    });
    const points = [
      [10, 0],
      [50, -6],
      [80, 0],
    ] as const;
    const line = { points, range: [0, 100], track: null } as const;
    expect(where({ ...line, type: "gain-line" }, 1)).toEqual({
      range: [10, 80],
      time: 50,
    });
    expect(where({ ...line, type: "gain-line" }, 2)).toEqual({
      range: [50, 100],
      time: 80,
    });
  });

  it("is said each time a level changes, as it is at none too, and let go", async () => {
    const { asked, heard, send, view } = make();
    const drag = async (y: number) => {
      send("gain", "pointermove", [60, y]);
      await frame();
    };
    try {
      send("gain", "pointerdown", [60, 40]);
      await drag(80);
      const [first] = heard;
      expect(first?.edit?.type).toBe("gain");
      expect(first).toMatchObject({ range: [20, 40], time: 20, track: null });
      await drag(80);
      expect(heard).toHaveLength(1);
      await drag(40);
      expect(heard.at(-1)).toEqual({
        edit: null,
        range: [20, 40],
        time: 20,
        track: null,
      });
      await drag(60);
      const last = heard.at(-1);
      expect(asked).toEqual([]);
      send("gain", "pointerup", [60, 60]);
      expect(heard.at(-1)).toBeNull();
      expect(asked).toEqual([last?.edit as WaveformEdit]);
    } finally {
      view.unmount();
    }
  });

  it("is said of a cue moved and of a length, and let go when it is dropped", async () => {
    const { asked, heard, part, send, view } = make();
    const mod = { ctrlKey: true, metaKey: true };
    try {
      send("control", "pointerdown", [100, 40], mod);
      send("control", "pointermove", [110, 40], mod);
      await frame();
      expect(heard.at(-1)).toMatchObject({
        edit: { from: 50, to: 55, type: "warp" },
        range: [30, 70],
        time: 55,
      });
      send("control", "pointercancel", [110, 40], mod);
      expect(heard.at(-1)).toBeNull();
      const end = part("selection-end").querySelector("input");
      const key = (name: string, init = {}) =>
        end?.dispatchEvent(
          new KeyboardEvent("keydown", {
            bubbles: true,
            cancelable: true,
            key: name,
            ...init,
          })
        );
      key("ArrowRight", { altKey: true });
      expect(heard.at(-1)?.edit?.type).toBe("length");
      key("Escape");
      expect(heard.at(-1)).toBeNull();
      expect(asked).toEqual([]);
    } finally {
      view.unmount();
    }
  });
});
