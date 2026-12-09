import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import { paint } from "@/registry/lib/webgl/editor/colormaps.ts";
import {
  type WaveformSpectrogramLook,
  type WaveformWaveLook,
  waveform,
} from "@/registry/primitives/waveform/core.ts";
import {
  lookOf,
  lookRefused,
  SPECTROGRAM_LOOK,
  WAVE_LOOK,
} from "@/registry/primitives/waveform/look.ts";

const markup =
  '<root aria-label="Take"><control><input aria-label="Position"/></control></root>';

describe("a spectrogram's look", () => {
  it("is audio.js's by default, a key given over it", () => {
    expect(lookOf()).toStrictEqual({
      depth: 80,
      gamma: 1,
      map: "grey",
      method: "reassigned",
      size: null,
    });
    expect(lookOf({ map: "magma" })).toStrictEqual({
      ...SPECTROGRAM_LOOK,
      map: "magma",
    });
  });

  it("refuses a key or a value it has not", () => {
    expect(lookRefused({ depth: 100, size: 2048 })).toBeNull();
    expect(lookRefused({ depth: 90 })).toContain("No depth 90");
    expect(
      lookRefused({ hue: 1 } as unknown as Partial<WaveformSpectrogramLook>)
    ).toContain('No look key "hue"');
  });

  it("paints 17 stops of a colormap bent by its gamma, none for grey", () => {
    expect(paint("grey")).toBeNull();
    const even = paint("viridis") ?? [];
    const bent = paint("viridis", 1.5) ?? [];
    expect(even).toHaveLength(17);
    expect(bent[0]).toBe(even[0]);
    expect(bent.at(-1)).toBe(even.at(-1));
    expect(bent[8]).not.toBe(even[8]);
  });

  it("is changed by an agent, a key at a time, and said whole", async () => {
    const looks: WaveformSpectrogramLook[] = [];
    const view = mount(
      waveform,
      {
        channels: [new Float32Array(44_100)],
        defaultView: "spectrogram",
        duration: 1,
        onSpectrogramLookChange: (look: WaveformSpectrogramLook) => {
          looks.push(look);
        },
      },
      markup
    );
    const agent = createAgent();
    const act = (action: string, ...args: unknown[]) =>
      agent.act({ steps: [{ action, args, ref: "Take" }] });
    const entry = () =>
      agent.snapshot().find((found) => found.label === "Take") as
        | Record<string, unknown>
        | undefined;
    try {
      expect(entry()?.spectrogramLook).toStrictEqual(SPECTROGRAM_LOOK);
      const done = await act("setSpectrogramLook", {
        gamma: 0.5,
        map: "magma",
      });
      expect(done.error?.message ?? "").toBe("");
      expect(entry()?.spectrogramLook).toStrictEqual({
        ...SPECTROGRAM_LOOK,
        gamma: 0.5,
        map: "magma",
      });
      await act("setSpectrogramLook", { method: "bands" });
      expect(looks.at(-1)).toStrictEqual({
        ...SPECTROGRAM_LOOK,
        gamma: 0.5,
        map: "magma",
        method: "bands",
      });
      expect((await act("setSpectrogramLook", { map: "jet" })).ok).toBe(false);
    } finally {
      view.unmount();
    }
  });

  it("is a wave's too, changed by an agent and refused out of its lists", async () => {
    const looks: WaveformWaveLook[] = [];
    const view = mount(
      waveform,
      {
        channels: [new Float32Array(44_100)],
        duration: 1,
        onWaveLookChange: (look: WaveformWaveLook) => {
          looks.push(look);
        },
      },
      markup
    );
    const agent = createAgent();
    const act = (asked: object) =>
      agent.act({
        steps: [{ action: "setWaveLook", args: [asked], ref: "Take" }],
      });
    try {
      expect((await act({ color: "bands" })).ok).toBe(true);
      expect(looks).toStrictEqual([{ ...WAVE_LOOK, color: "bands" }]);
      expect((await act({ depth: 80 })).ok).toBe(false);
      expect((await act({ fill: "hatched" })).ok).toBe(false);
    } finally {
      view.unmount();
    }
  });
});
