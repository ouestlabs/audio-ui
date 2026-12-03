import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import { type WaveformBand, waveform } from ".";
import { frequencyAt } from "./frequencies";

const markup =
  '<root aria-label="Take"><control><selection/><fade-in><fade-in-input aria-label="Fade in"/></fade-in><box><box-input aria-label="Band"/></box><input aria-label="Position"/></control></root>';

/** A pointer's moves are heard once a frame. */
const frame = () => new Promise((resolve) => setTimeout(resolve, 30));

/** A second at 44.1 kHz as a spectrogram, over 200 px by 100: a time is a 200th of a second a pixel. */
function make(options: Record<string, unknown> = {}) {
  const bands: (WaveformBand | null)[] = [];
  const view = mount(
    waveform,
    {
      channels: [new Float32Array(44_100)],
      duration: 1,
      onBandChange: (band: WaveformBand | null) => {
        bands.push(band);
      },
      editable: true,
      selectable: true,
      defaultView: "spectrogram",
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
        buttons: type === "pointerdown" || type === "pointermove" ? 1 : 0,
        cancelable: true,
        clientX,
        clientY,
        ctrlKey: true,
        metaKey: true,
        pointerId: 1,
        pointerType: "mouse",
        ...init,
      })
    );
  const drag = async (from: [number, number], to: [number, number]) => {
    send("pointerdown", ...from);
    send("pointermove", (from[0] + to[0]) / 2, (from[1] + to[1]) / 2);
    await frame();
    send("pointermove", ...to);
    await frame();
    return () => send("pointerup", ...to);
  };
  const key = (name: string) =>
    part("box-input").dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        key: name,
      })
    );
  return { bands, drag, key, part, send, view };
}

const near = (band: WaveformBand | null) => band?.map(Math.round);

describe("a box of the spectrogram", () => {
  it("is drawn with mod held, a time range and a band in Hz, and selected once let go", async () => {
    const { bands, drag, part, view } = make();
    try {
      const release = await drag([40, 25], [120, 75]);
      expect(view.state.boxing?.range).toStrictEqual([0.2, 0.6]);
      expect(part("box").hidden).toBe(false);
      expect(part("selection").hidden).toBe(true);
      release();
      const band = [
        frequencyAt("log", 0.25, 22_050),
        frequencyAt("log", 0.75, 22_050),
      ] as const;
      expect(view.state.selection).toStrictEqual([0.2, 0.6]);
      expect(near(view.state.band)).toStrictEqual(near(band));
      expect(near(bands.at(-1) ?? null)).toStrictEqual(near(band));
      expect(view.state.boxing).toBeNull();
      expect(part("selection").hasAttribute("data-band")).toBe(true);
      expect(part("fade-in").hidden).toBe(true);
      expect(part("box-input").getAttribute("aria-valuetext")).toBe(
        "115 to 3.83k Hz"
      );
      expect(
        document.querySelectorAll('[data-slot="waveform-box-rect"]')
      ).toHaveLength(1);
    } finally {
      view.unmount();
    }
  });

  it("is a caret only clicked, and goes with a caret or a range drawn anew", async () => {
    const { bands, drag, send, view } = make();
    try {
      (await drag([40, 25], [120, 75]))();
      send("pointerdown", 160, 50);
      send("pointerup", 160, 50);
      expect(view.state.selection).toBeNull();
      expect(view.state.band).toBeNull();
      expect(bands.at(-1)).toBeNull();
      expect(view.state.value).toBeCloseTo(0.8);
    } finally {
      view.unmount();
    }
  });

  it("is moved and resized from the keys, and let go with Delete", () => {
    const { key, view } = make({
      defaultBand: [1000, 4000],
      defaultSelection: [0.2, 0.6],
    });
    try {
      key("ArrowUp");
      const [low = 0, high = 0] = view.state.band ?? [];
      expect(low).toBeGreaterThan(1000);
      expect(high / low).toBeCloseTo(4);
      key("PageUp");
      key("PageUp");
      expect(view.state.band?.[1]).toBeCloseTo(22_050);
      key("-");
      expect(view.state.band?.[1]).toBeLessThan(22_050);
      key("Delete");
      expect(view.state.band).toBeNull();
      expect(view.state.selection).toStrictEqual([0.2, 0.6]);
    } finally {
      view.unmount();
    }
  });

  it("is selected and read by an agent, a spectrogram's alone", async () => {
    const { view } = make();
    const agent = createAgent();
    const act = (action: string, ...args: unknown[]) =>
      agent.act({ steps: [{ action, args, ref: "Take" }] });
    const entry = () =>
      agent.snapshot().find((found) => found.label === "Take") as
        | Record<string, unknown>
        | undefined;
    try {
      expect((await act("setBand", [100, 200])).ok).toBe(false);
      const done = await act("selectBox", [0.1, 0.3], [500, 2000]);
      expect(done.error?.message ?? "").toBe("");
      expect(entry()?.band).toStrictEqual([500, 2000]);
      expect(entry()?.selection).toStrictEqual([0.1, 0.3]);
      expect((await act("setBand", [2000, 500])).ok).toBe(false);
      const cleared = await act("clearBand");
      expect(cleared.error?.message ?? "").toBe("");
      expect(entry()?.band).toBeNull();
      await act("setView", "wave");
      expect((await act("selectBox", [0.1, 0.3], [500, 2000])).ok).toBe(false);
    } finally {
      view.unmount();
    }
  });
});
