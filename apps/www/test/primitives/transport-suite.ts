import { describe, expect, test } from "bun:test";
import {
  createSilentPlayer,
  type Player,
  type TransportLoop,
} from "@/registry/primitives/transport/core.ts";
import { key } from "./helpers.ts";

/**
 * One suite for the transport in every framework: it writes no markup of its
 * own, only drives the DOM a framework renders from the same `core.ts`, and
 * finds each part by its `data-slot`. Every framework renders the same bar:
 * rewind, play, loop, metronome, record, position, seek and time.
 */

interface ChangeDetails {
  cancel: () => void;
  reason: string;
}

export interface TransportOptions {
  defaultLoop?: TransportLoop | null;
  onLoopChange?: (loop: TransportLoop | null, details: ChangeDetails) => void;
  player?: Player;
  [option: string]: unknown;
}

/** What the suite asks a framework to render. */
export interface TransportTree {
  options: TransportOptions & {
    onLoopChange: (loop: TransportLoop | null, details: ChangeDetails) => void;
    onMetronomeChange: (metronome: boolean, details: ChangeDetails) => void;
    onRecordingChange: (recording: boolean, details: ChangeDetails) => void;
    player: Player;
  };
}

/** A transport a framework rendered. */
export interface Mounted {
  act: (interact: () => void) => Promise<void>;
  container: HTMLElement;
  unmount: () => void;
}

export type MountTransport = (tree: TransportTree) => Promise<Mounted>;

/** Eight bars at 120 BPM, in seconds. */
const LENGTH = 16;

const LOOP: TransportLoop = { end: 16, on: true, start: 0 };

async function render(mount: MountTransport, options: TransportOptions = {}) {
  const player = options.player ?? createSilentPlayer(LENGTH);
  const loops: (TransportLoop | null)[] = [];
  const metronomes: boolean[] = [];
  const recordings: boolean[] = [];
  const mounted = await mount({
    options: {
      ...options,
      onLoopChange: (loop, details) => {
        loops.push(loop);
        options.onLoopChange?.(loop, details);
      },
      onMetronomeChange: (metronome) => {
        metronomes.push(metronome);
      },
      onRecordingChange: (recording) => {
        recordings.push(recording);
      },
      player,
    },
  });
  const part = <T extends HTMLElement = HTMLElement>(name: string) =>
    mounted.container.querySelector(`[data-slot="transport-${name}"]`) as T;
  return {
    ...mounted,
    loops,
    metronomes,
    part,
    player,
    recordings,
    root: mounted.container.querySelector(
      '[data-slot="transport"]'
    ) as HTMLElement,
    seek: part<HTMLInputElement>("seek"),
    // A playing player asks for frames until it pauses: the suite leaves none behind.
    unmount: () => {
      player.pause();
      mounted.unmount();
    },
  };
}

export function transportSuite(framework: string, mount: MountTransport) {
  describe(`the transport in ${framework}`, () => {
    test("a group of named buttons, a range and two readouts", async () => {
      const t = await render(mount);
      expect(t.root.getAttribute("role")).toBe("group");
      expect(t.part("rewind").getAttribute("aria-label")).toBe(
        "Back to the start"
      );
      expect(t.part("play").getAttribute("aria-label")).toBe("Play");
      expect(t.part("play").getAttribute("type")).toBe("button");
      expect(t.part("metronome").getAttribute("aria-pressed")).toBe("false");
      expect(t.part("record").getAttribute("aria-pressed")).toBe("false");
      // With no loop to play inside, the loop button has nothing to switch.
      expect(t.part<HTMLButtonElement>("loop").disabled).toBe(true);
      expect(t.seek.type).toBe("range");
      expect(t.seek.max).toBe("16");
      expect(t.part("position").textContent).toBe("1.1.1");
      expect(t.part("time").textContent).toBe("0:00 / 0:16");
      t.unmount();
    });

    test("Play plays the player and Pause pauses it", async () => {
      const t = await render(mount);
      await t.act(() => t.part("play").click());
      expect(t.player.playing).toBe(true);
      expect(t.root.hasAttribute("data-playing")).toBe(true);
      expect(t.part("play").getAttribute("aria-label")).toBe("Pause");
      await t.act(() => t.part("play").click());
      expect(t.player.playing).toBe(false);
      expect(t.root.hasAttribute("data-playing")).toBe(false);
      expect(t.part("play").getAttribute("aria-label")).toBe("Play");
      t.unmount();
    });

    test("the readouts and the range follow the player", async () => {
      const t = await render(mount);
      await t.act(() => {
        t.player.time = 2.5;
      });
      // 2.5 seconds at 120 BPM is the second beat of bar 2.
      expect(t.part("position").textContent).toBe("2.2.1");
      expect(t.part("time").textContent).toBe("0:02 / 0:16");
      expect(t.seek.value).toBe("2.5");
      expect(t.seek.getAttribute("aria-valuetext")).toBe("0:02 of 0:16");
      t.unmount();
    });

    test("a frame writes on the range only what changed: its length and its words stay while the time moves within a second", async () => {
      const t = await render(mount);
      await t.act(() => {
        t.player.time = 2.1;
      });
      const written: string[] = [];
      const observer = new MutationObserver((records) => {
        for (const record of records) {
          written.push(record.attributeName ?? "");
        }
      });
      observer.observe(t.seek, { attributes: true });
      await t.act(() => {
        t.player.time = 2.4;
      });
      await t.act(() => {
        t.player.time = 2.7;
      });
      await Promise.resolve();
      observer.disconnect();
      expect(t.seek.value).toBe("2.7");
      expect(written).not.toContain("max");
      expect(written).not.toContain("aria-valuetext");
      t.unmount();
    });

    test("the readouts write their text in place: the same text node, its data changed", async () => {
      const t = await render(mount);
      await t.act(() => {
        t.player.time = 0.5;
      });
      const position = t.part("position").firstChild;
      const time = t.part("time").firstChild;
      await t.act(() => {
        t.player.time = 2.5;
      });
      expect(t.part("position").textContent).toBe("2.2.1");
      expect(t.part("position").firstChild).toBe(position);
      expect(t.part("time").textContent).toBe("0:02 / 0:16");
      expect(t.part("time").firstChild).toBe(time);
      t.unmount();
    });

    test("the range seeks, and Back to the start goes home", async () => {
      const t = await render(mount);
      await t.act(() => {
        t.seek.value = "6";
        t.seek.dispatchEvent(new Event("input", { bubbles: true }));
      });
      expect(t.player.time).toBe(6);
      expect(t.part("position").textContent).toBe("4.1.1");
      await t.act(() => t.part("rewind").click());
      expect(t.player.time).toBe(0);
      t.unmount();
    });

    test("Space plays and pauses, and Home goes back to the start", async () => {
      const t = await render(mount);
      t.player.time = 4;
      await t.act(() => key(t.root, " "));
      expect(t.player.playing).toBe(true);
      await t.act(() => key(t.root, " "));
      expect(t.player.playing).toBe(false);
      await t.act(() => key(t.root, "Home"));
      expect(t.player.time).toBe(0);
      t.unmount();
    });

    test("the loop switches off and on, and says so", async () => {
      const t = await render(mount, { defaultLoop: LOOP });
      expect(t.part("loop").getAttribute("aria-pressed")).toBe("true");
      expect(t.root.hasAttribute("data-loop")).toBe(true);
      await t.act(() => t.part("loop").click());
      expect(t.loops).toEqual([{ ...LOOP, on: false }]);
      expect(t.part("loop").getAttribute("aria-pressed")).toBe("false");
      expect(t.root.hasAttribute("data-loop")).toBe(false);
      await t.act(() => t.part("loop").click());
      expect(t.loops.at(-1)).toEqual(LOOP);
      t.unmount();
    });

    test("cancel() in onLoopChange keeps the loop as it was", async () => {
      const t = await render(mount, {
        defaultLoop: LOOP,
        onLoopChange: (_loop, details) => details.cancel(),
      });
      await t.act(() => t.part("loop").click());
      expect(t.part("loop").getAttribute("aria-pressed")).toBe("true");
      t.unmount();
    });

    test("the metronome and the record button switch, and say so", async () => {
      const t = await render(mount);
      await t.act(() => t.part("metronome").click());
      expect(t.metronomes).toEqual([true]);
      expect(t.part("metronome").getAttribute("aria-pressed")).toBe("true");
      expect(t.root.hasAttribute("data-metronome")).toBe(true);
      await t.act(() => t.part("record").click());
      expect(t.recordings).toEqual([true]);
      expect(t.part("record").getAttribute("aria-pressed")).toBe("true");
      expect(t.root.hasAttribute("data-recording")).toBe(true);
      t.unmount();
    });
  });
}
