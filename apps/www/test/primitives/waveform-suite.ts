import { describe, expect, test } from "bun:test";
import { createController } from "@ui-sdk/core";
import { createSource } from "@/registry/primitives/primitive";
import type { WaveformApi } from "@/registry/primitives/waveform/core.ts";
import { assist, assistEach, key, mockRect, pointer } from "./helpers.ts";

/**
 * One suite for the waveform in every framework: it writes no markup of its
 * own, only drives the DOM a framework renders from the same `waveform.ts`,
 * and finds each part by its `data-slot`.
 */

interface ChangeDetails {
  cancel: () => void;
  reason: string;
  source?: string;
}

interface RegionDetails extends ChangeDetails {
  edge: string;
  region: string;
}

export interface WaveformOptions {
  [option: string]: unknown;
}

/** What the suite asks a framework to render, besides the waveform itself. */
export interface WaveformTree {
  control?: { label?: string };
  hover?: { format: (value: number) => string };
  marker?: { value: number };
  options: WaveformOptions & {
    onRegionChange: (value: number[], details: RegionDetails) => void;
    onRegionCommitted: (value: number[], details: RegionDetails) => void;
    onSelectionChange: (value: number[], details: ChangeDetails) => void;
    onValueChange: (value: number, details: ChangeDetails) => void;
    onValueCommit: (value: number, details: { reason: string }) => void;
  };
  playhead?: boolean;
  region?: {
    defaultValue?: number[];
    label?: string;
    region: string;
    value?: number[];
  };
  thumb?: boolean;
  wave?: boolean;
}

/** A waveform a framework rendered. */
export interface Mounted {
  act: (interact: () => void) => Promise<void>;
  container: HTMLElement;
  unmount: () => void;
}

export type MountWaveform = (tree: WaveformTree) => Promise<Mounted>;

async function render(
  mount: MountWaveform,
  tree: Omit<WaveformTree, "options"> = {},
  options: WaveformOptions = {}
) {
  const changes: [number, string, string | undefined][] = [];
  const commits: [number, string][] = [];
  const regions: [number[], string, string, string][] = [];
  const regionCommits: [number[], string, string, string][] = [];
  const selections: number[][] = [];
  const mounted = await mount({
    control: {},
    ...tree,
    options: {
      duration: 100,
      ...options,
      onRegionChange: (value, details) => {
        regions.push([
          [...value],
          details.region,
          details.edge,
          details.reason,
        ]);
      },
      onRegionCommitted: (value, details) => {
        regionCommits.push([
          [...value],
          details.region,
          details.edge,
          details.reason,
        ]);
      },
      onSelectionChange: (value) => {
        selections.push([...value]);
      },
      onValueChange: (value, details) => {
        changes.push([value, details.reason, details.source]);
        (
          options.onValueChange as
            | ((v: number, d: ChangeDetails) => void)
            | undefined
        )?.(value, details);
      },
      onValueCommit: (value, details) => {
        commits.push([value, details.reason]);
      },
    },
  });
  const one = (slot: string) =>
    mounted.container.querySelector(
      `[data-slot="waveform-${slot}"]`
    ) as HTMLElement;
  const root = mounted.container.querySelector(
    '[data-slot="waveform"]'
  ) as HTMLElement;
  const control = one("control");
  const box = { bottom: 20, height: 20, right: 100, width: 100 };
  mockRect(root, box);
  if (control) {
    mockRect(control, box);
  }
  return {
    ...mounted,
    changes,
    commits,
    control,
    hover: one("hover"),
    input: one("input")?.matches("input")
      ? (one("input") as HTMLInputElement)
      : (one("input")?.querySelector("input") as HTMLInputElement),
    marker: one("marker"),
    playhead: one("playhead"),
    region: one("region"),
    regionCommits,
    regions,
    root,
    selections,
    thumb: one("thumb"),
    wave: one("wave"),
  };
}

const styleOf = (element: HTMLElement | undefined) =>
  element?.getAttribute("style") ?? "";

/** Waits for the frame a drag reports its moves on. */
const frame = () => new Promise((resolve) => setTimeout(resolve, 30));

export function waveformSuite(framework: string, mount: MountWaveform) {
  describe(`the waveform in ${framework}`, () => {
    test("the position is a CSS variable the playhead and thumb follow, written on them alone", async () => {
      const p = await render(
        mount,
        { playhead: true, thumb: true },
        { value: 25 }
      );
      expect(styleOf(p.playhead)).toContain("--waveform-position: 25%");
      expect(styleOf(p.playhead)).toContain("left: var(--waveform-position)");
      expect(styleOf(p.thumb)).toContain("--waveform-position: 25%");
      expect(styleOf(p.thumb)).toContain("translateX(-50%)");
      expect(styleOf(p.root)).not.toContain("--waveform-position");
      p.unmount();
    });

    test("a live source moves the playhead in the DOM, and writes nothing on the root", async () => {
      const source = createSource(10);
      const p = await render(mount, { playhead: true }, { source });
      expect(styleOf(p.playhead)).toContain("--waveform-position: 10%");
      const rootStyle = styleOf(p.root);
      await p.act(() => source.set(60));
      expect(styleOf(p.playhead)).toContain("--waveform-position: 60%");
      expect(styleOf(p.root)).toBe(rootStyle);
      p.unmount();
    });

    test("a press seeks to the pointer, a drag scrubs, and the end commits", async () => {
      const p = await render(mount, { playhead: true });
      await p.act(() => {
        pointer(p.control, "pointerdown", { clientX: 40, pointerId: 1 });
      });
      expect(p.changes.at(-1)).toEqual([40, "press", "mouse"]);
      expect(p.control.hasAttribute("data-dragging")).toBe(true);
      await p.act(() => {
        pointer(p.control, "pointermove", { clientX: 70, pointerId: 1 });
      });
      await frame();
      await p.act(() => undefined);
      expect(p.changes.at(-1)).toEqual([70, "drag", "mouse"]);
      expect(styleOf(p.playhead)).toContain("--waveform-position: 70%");
      await p.act(() => {
        pointer(p.control, "pointerup", { clientX: 70, pointerId: 1 });
      });
      expect(p.commits.at(-1)?.[0]).toBe(70);
      expect(p.control.hasAttribute("data-dragging")).toBe(false);
      p.unmount();
    });

    test("the input names the control, reads the position, and takes the keys", async () => {
      const p = await render(mount, { control: { label: "Position" } });
      expect(p.input.getAttribute("aria-label")).toBe("Position");
      expect(p.input.type).toBe("range");
      expect(p.input.getAttribute("aria-valuetext")).toBe("0%");
      await p.act(() => key(p.input, "ArrowRight"));
      expect(p.changes.at(-1)).toEqual([1, "keyboard", "keyboard"]);
      await p.act(() => key(p.input, "End"));
      expect(p.changes.at(-1)?.[0]).toBe(100);
      expect(p.input.getAttribute("aria-valuetext")).toBe("100%");
      p.unmount();
    });

    test("a change can be refused", async () => {
      const p = await render(
        mount,
        { playhead: true },
        {
          onValueChange: (_value: number, details: ChangeDetails) =>
            details.cancel(),
        }
      );
      await p.act(() => key(p.input, "ArrowRight"));
      expect(p.changes).toHaveLength(1);
      expect(styleOf(p.playhead)).toContain("--waveform-position: 0%");
      p.unmount();
    });

    test("a value set by assistive technology is taken by each native input, and told once", async () => {
      const p = await render(mount, {
        region: { defaultValue: [20, 50], region: "loop" },
      });
      expect(
        await assistEach(p, () => [
          p.changes.length + p.regions.length,
          p.commits.length + p.regionCommits.length,
        ])
      ).toEqual([]);
      p.unmount();
    });

    test("a value set by assistive technology can be refused, and the input shows the one kept", async () => {
      const p = await render(
        mount,
        {},
        {
          onValueChange: (_value: number, details: ChangeDetails) =>
            details.cancel(),
        }
      );
      await p.act(() => assist(p.input, 40));
      expect(p.changes).toHaveLength(1);
      expect(p.commits).toEqual([]);
      expect(p.input.value).toBe("0");
      p.unmount();
    });

    test("a controller made outside calls its commands, as the app's own menu does, until the waveform goes", async () => {
      const controller = createController<WaveformApi>();
      const p = await render(mount, {}, { controller, selectable: true });
      await p.act(() => controller.select([20, 40]));
      expect(p.selections.at(-1)).toEqual([20, 40]);
      await p.act(() => controller.setValue(60));
      expect(p.changes.at(-1)?.[0]).toBe(60);
      p.unmount();
      await frame();
      expect(controller.select([50, 70])).toBeUndefined();
      expect(p.selections.at(-1)).toEqual([20, 40]);
    });

    test("a disabled waveform takes no seek and no key", async () => {
      const p = await render(mount, {}, { disabled: true });
      await p.act(() => {
        pointer(p.control, "pointerdown", { clientX: 40, pointerId: 1 });
      });
      await p.act(() => key(p.input, "ArrowRight"));
      expect(p.changes).toHaveLength(0);
      expect(p.root.hasAttribute("data-disabled")).toBe(true);
      p.unmount();
    });

    test("a waveform still loading waits: nothing to seek yet", async () => {
      const p = await render(mount, {}, { loading: true });
      await p.act(() => {
        pointer(p.control, "pointerdown", { clientX: 40, pointerId: 1 });
      });
      expect(p.changes).toHaveLength(0);
      expect(p.root.hasAttribute("data-loading")).toBe(true);
      p.unmount();
    });

    test("a range shows a stretch: the position and a marker follow it, outside it a playhead is marked", async () => {
      const p = await render(
        mount,
        { marker: { value: 25 }, playhead: true },
        { range: [0, 50], value: 25 }
      );
      expect(styleOf(p.playhead)).toContain("--waveform-position: 50%");
      expect(styleOf(p.marker)).toContain("left: 50%");
      expect(p.root.hasAttribute("data-outside")).toBe(false);
      p.unmount();
      const outside = await render(
        mount,
        { playhead: true },
        { range: [0, 50], value: 75 }
      );
      expect(outside.root.hasAttribute("data-outside")).toBe(true);
      expect(styleOf(outside.playhead)).toContain("--waveform-position: 100%");
      outside.unmount();
    });

    test("a hover shows where the pointer is, and goes when it leaves", async () => {
      const p = await render(mount, {
        hover: { format: (value) => `${Math.round(value)}s` },
      });
      expect(p.hover.hasAttribute("hidden")).toBe(true);
      await p.act(() => {
        pointer(p.control, "pointermove", { clientX: 30, pointerId: 1 });
      });
      await frame();
      await p.act(() => undefined);
      expect(p.hover.hasAttribute("hidden")).toBe(false);
      expect(p.hover.textContent).toBe("30s");
      expect(styleOf(p.hover)).toContain("left: 30%");
      await p.act(() => {
        p.control.dispatchEvent(new PointerEvent("pointerleave"));
      });
      expect(p.hover.hasAttribute("hidden")).toBe(true);
      p.unmount();
    });

    test("a Shift drag selects a stretch, reported to whoever listens", async () => {
      const p = await render(mount);
      await p.act(() => {
        pointer(p.control, "pointerdown", {
          clientX: 20,
          pointerId: 1,
          shiftKey: true,
        });
        pointer(p.control, "pointermove", { clientX: 60, pointerId: 1 });
      });
      await frame();
      await p.act(() => undefined);
      expect(p.selections.at(-1)).toEqual([20, 60]);
      expect(p.changes).toHaveLength(0);
      await p.act(() => {
        pointer(p.control, "pointerup", { clientX: 60, pointerId: 1 });
      });
      p.unmount();
    });

    test("a region is placed over the stretch it spans, and its body moves it", async () => {
      const p = await render(mount, {
        region: { defaultValue: [20, 50], region: "loop" },
      });
      expect(styleOf(p.region)).toContain("left: 20%");
      expect(styleOf(p.region)).toContain("width: 30%");
      await p.act(() => {
        pointer(p.region, "pointerdown", { clientX: 30, pointerId: 1 });
        pointer(p.region, "pointermove", { clientX: 40, pointerId: 1 });
      });
      await frame();
      await p.act(() => undefined);
      expect(p.regions.at(-1)).toEqual([[30, 60], "loop", "both", "drag"]);
      expect(p.changes).toHaveLength(0);
      expect(styleOf(p.region)).toContain("left: 30%");
      await p.act(() => {
        pointer(p.region, "pointerup", { clientX: 40, pointerId: 1 });
      });
      p.unmount();
    });

    test("a region's edges resize it by dragging or from their own inputs", async () => {
      const p = await render(mount, {
        region: { defaultValue: [20, 50], label: "Loop", region: "loop" },
      });
      const start = p.root.querySelector(
        '[data-slot="waveform-region-start"]'
      ) as HTMLElement;
      const end = p.root.querySelector(
        '[data-slot="waveform-region-end"]'
      ) as HTMLElement;
      expect(start.getAttribute("data-edge")).toBe("start");
      expect(end.getAttribute("data-edge")).toBe("end");
      await p.act(() => {
        pointer(end, "pointerdown", { clientX: 50, pointerId: 1 });
        pointer(end, "pointermove", { clientX: 80, pointerId: 1 });
        pointer(end, "pointerup", { clientX: 80, pointerId: 1 });
      });
      expect(p.regions.at(-1)).toEqual([[20, 80], "loop", "end", "drag"]);
      const input = start.querySelector("input") as HTMLInputElement;
      expect(input.getAttribute("aria-label")).toBe("Loop start");
      await p.act(() => key(input, "ArrowRight"));
      expect(p.regions.at(-1)?.[2]).toBe("start");
      expect(p.regions.at(-1)?.[3]).toBe("keyboard");
      p.unmount();
    });

    test("a key on a controlled region commits the region it reported", async () => {
      // The app has not given the new region back yet when the commit is made.
      const p = await render(mount, {
        region: { label: "Loop", region: "loop", value: [20, 50] },
      });
      const start = p.root.querySelector(
        '[data-slot="waveform-region-start"]'
      ) as HTMLElement;
      const input = start.querySelector("input") as HTMLInputElement;
      await p.act(() => key(input, "ArrowRight"));
      expect(p.regions.at(-1)?.[0]).toEqual([21, 50]);
      expect(p.regionCommits.at(-1)?.[0]).toEqual([21, 50]);
      p.unmount();
    });

    test("the wave is a canvas the painter it is given draws the samples on", async () => {
      const painted: { canvas: HTMLCanvasElement; duration: number }[] = [];
      const shown: (readonly number[])[] = [];
      let destroyed = 0;
      const channels = [new Float32Array(100), new Float32Array(100)];
      const paint = {
        wave: (
          target: HTMLCanvasElement,
          options: { duration: number; range: readonly number[] }
        ) => {
          painted.push({ canvas: target, duration: options.duration });
          shown.push(options.range);
          return {
            destroy: () => {
              destroyed += 1;
            },
            show: (range: readonly number[]) => {
              shown.push(range);
            },
            wear: () => undefined,
          };
        },
      };
      const p = await render(mount, { wave: true }, { channels, paint });
      const canvas = p.wave.matches("canvas")
        ? p.wave
        : p.wave.querySelector("canvas");
      expect(canvas).toBeTruthy();
      expect(painted).toHaveLength(1);
      expect(painted[0]?.canvas).toBe(canvas as HTMLCanvasElement);
      expect(painted[0]?.duration).toBe(100);
      expect(shown.at(-1)).toEqual([0, 100]);
      p.unmount();
      await frame();
      expect(destroyed).toBe(1);
    });
  });
}
