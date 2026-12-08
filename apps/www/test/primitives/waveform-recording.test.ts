import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import { waveform } from "@/registry/primitives/waveform/core.ts";
import {
  takeColumns,
  type WaveformRecording,
} from "@/registry/primitives/waveform/paint-take.ts";

const markup =
  '<root aria-label="Take"><control><wave/><take/><input aria-label="Position"/></control></root>';

/** A take of 2 seconds at 10 samples a second, from 95 s, past the end of a sound of 100. */
const take = (length: number): WaveformRecording => ({
  at: 95,
  channels: [
    Float32Array.from({ length: 200 }, (_, index) => (index % 2 ? 0.5 : -0.25)),
  ],
  length,
  rate: 10,
});

function make(recording: WaveformRecording | null) {
  const view = mount(
    waveform,
    {
      channels: [new Float32Array(1000)],
      duration: 100,
      editable: true,
      range: [60, 100],
      recording,
      selectable: true,
      zoomable: true,
    },
    markup
  );
  const part = (slot: string) =>
    document.querySelector<HTMLElement>(
      `[data-slot="waveform-${slot}"]`
    ) as HTMLElement;
  part("control").getBoundingClientRect = () => new DOMRect(0, 0, 200, 96);
  return { part, view };
}

describe("a take being recorded", () => {
  it("is shown where it goes, the window long enough for it, and nothing edited meanwhile", () => {
    const { part, view } = make(take(100));
    try {
      expect(view.state).toMatchObject({
        duration: 105,
        soundDuration: 100,
        take: { at: 95, end: 105, track: null },
      });
      expect(part("take").hidden).toBe(false);
    } finally {
      view.unmount();
    }
  });

  it("is read by an agent, which edits nothing while it goes", async () => {
    const { view } = make(take(20));
    try {
      const agent = createAgent();
      const entry = agent
        .snapshot()
        .find((found) => found.label === "Take") as Record<string, unknown>;
      expect(entry.take).toStrictEqual({ at: 95, end: 97, track: null });
      await agent.act({
        steps: [{ action: "setSelection", args: [[10, 20]], ref: "Take" }],
      });
      expect(view.state.selection).toBeNull();
    } finally {
      view.unmount();
    }
  });

  it("leaves no part once it is stopped", () => {
    const { part, view } = make(null);
    try {
      expect(view.state.take).toBeNull();
      expect(view.state.duration).toBe(100);
      expect(part("take").hidden).toBe(true);
    } finally {
      view.unmount();
    }
  });
});

describe("the columns a take is drawn in", () => {
  it("are the lowest and highest of what has come, none past it", () => {
    // 95 to 97 s over 4 columns: half a second, 5 samples, each; 12 have come.
    const columns = takeColumns(take(12), 0, [95, 97], 4);
    expect([...columns.subarray(0, 6)]).toEqual([
      -0.25, 0.5, -0.25, 0.5, -0.25, 0.5,
    ]);
    expect(Number.isNaN(columns[6] ?? 0)).toBe(true);
  });
});
