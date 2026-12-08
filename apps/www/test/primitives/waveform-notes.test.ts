import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import { waveform } from "@/registry/primitives/waveform/core.ts";
import {
  describeEdit,
  piecesOf,
  type WaveformEdit,
} from "@/registry/primitives/waveform/edits.ts";
import {
  describeSemitones,
  keysOf,
  keyY,
  noteName,
  type WaveformNote,
} from "@/registry/primitives/waveform/notes.ts";

const C4 = 261.63;
const notes: WaveformNote[] = [
  { duration: 10, freq: C4, time: 20 },
  { duration: 10, freq: C4 * 2 ** (7 / 12), time: 50 },
];
const markup =
  '<root aria-label="Voice"><control><wave/><spectrogram/><notes/><selection/><input aria-label="Position"/></control></root>';
/** A pointer's moves are heard once a frame. */
const frame = () => new Promise((resolve) => setTimeout(resolve, 30));

function make(options: Record<string, unknown> = {}) {
  const asked: WaveformEdit[] = [];
  const view = mount(
    waveform,
    {
      channels: [new Float32Array(1000)],
      duration: 100,
      editable: true,
      notes,
      onEdit: (edit: WaveformEdit) => {
        asked.push(edit);
      },
      selectable: true,
      defaultView: "notes",
      ...options,
    },
    markup
  );
  const part = (slot: string) =>
    document.querySelector<HTMLElement>(
      `[data-slot="waveform-${slot}"]`
    ) as HTMLElement;
  const control = part("control");
  control.getBoundingClientRect = () => new DOMRect(0, 0, 200, 100);
  const send = (type: string, clientX: number, clientY: number, init = {}) =>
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
  return { asked, part, send, view };
}

describe("the notes of a voice", () => {
  it("are named and placed on a piano's keys, two octaves at least", () => {
    expect(noteName(C4)).toBe("C4");
    expect(noteName(450)).toBe("A4+39ct");
    expect(keysOf(notes)).toEqual([51, 76]);
    const row = [0, 240] as const;
    const keys = keysOf(notes);
    // The higher note is drawn higher.
    expect(keyY(67, row, keys)).toBeLessThan(keyY(60, row, keys));
    expect(describeSemitones(2)).toBe("+2st");
    expect(describeSemitones(-0.3)).toBe("−30ct");
    expect(describeSemitones(1.5)).toBe("+1st 50ct");
  });

  it("are drawn in the notes view alone, over the wave's place", () => {
    const { part, view } = make();
    try {
      expect(part("notes").hidden).toBe(false);
      expect(part("wave").hidden).toBe(true);
      expect(part("spectrogram").hidden).toBe(true);
      view.api.setView("wave");
      expect(part("notes").hidden).toBe(true);
      expect(part("wave").hidden).toBe(false);
    } finally {
      view.unmount();
    }
  });
});

describe("a pitch", () => {
  it("is asked by an agent over what is selected, and keeps the sound as long", async () => {
    const { asked, view } = make({ defaultSelection: [20, 30] });
    try {
      await createAgent().act({
        steps: [{ action: "pitch", args: [3], ref: "Voice" }],
      });
      const edit = asked.at(-1) as WaveformEdit;
      expect(edit).toMatchObject({
        range: [20, 30],
        semitones: 3,
        type: "pitch",
      });
      expect(describeEdit(edit, String)).toBe("Pitch +3st");
      expect(piecesOf(edit, 100)).toEqual([{ from: [0, 100], gain: 1, to: 0 }]);
      expect(() => view.api.pitch(0)).toThrow();
    } finally {
      view.unmount();
    }
  });

  it("is dragged up or down from what is selected, a semitone a key, in cents with mod", async () => {
    const { asked, send, view } = make({ defaultSelection: [20, 30] });
    try {
      send("pointerdown", 50, 60);
      send("pointermove", 50, 30);
      await frame();
      const drafted = view.state.edit as Extract<
        WaveformEdit,
        { type: "pitch" }
      >;
      expect(drafted.type).toBe("pitch");
      expect(drafted.semitones).toBeGreaterThan(0);
      expect(Number.isInteger(drafted.semitones)).toBe(true);
      send("pointermove", 50, 70, { ctrlKey: true });
      await frame();
      const finer = view.state.edit as typeof drafted;
      expect(finer.semitones).toBeLessThan(0);
      send("pointerup", 50, 70);
      expect(asked.at(-1)).toMatchObject({ range: [20, 30], type: "pitch" });
      // Not in the wave view: there it carries the selection.
      view.api.setView("wave");
      send("pointerdown", 50, 60);
      send("pointermove", 80, 60);
      await frame();
      expect(view.state.edit?.type).toBe("move");
      send("pointerup", 80, 60);
    } finally {
      view.unmount();
    }
  });
});
