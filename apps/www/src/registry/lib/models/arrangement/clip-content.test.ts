import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { createSequence, type Item } from "../sequence";
import { type ClipSource, createSources, keptOf } from "../sources";
import {
  bindClipContent,
  drawnPast,
  markTurns,
  noteBars,
  soundStretches,
} from "./clip-content";

/** Four beats of sound at 120 bpm: two seconds, a sample a millisecond. */
const CHANNELS = [new Float32Array(2000)];
const SOUND: ClipSource = {
  channels: CHANNELS,
  id: "beat",
  kind: "audio",
  rate: 1000,
  tempo: 120,
};
const sources = {
  source: (id: string | undefined) => (id === "beat" ? SOUND : undefined),
};
const clip = (fields: Partial<Item>): Item => ({
  id: "a",
  lane: "drums",
  length: 4,
  source: "beat",
  start: 0,
  ...fields,
});

describe("soundStretches", () => {
  it("draws a sound kept in a file from its leaves", () => {
    const kept = keptOf(CHANNELS);
    const [stretch] = soundStretches(
      clip({}),
      {
        source: () => ({
          id: "beat",
          kept,
          kind: "audio",
          rate: 1000,
          tempo: 120,
        }),
      },
      [0, 4],
      10
    );
    expect(stretch).toMatchObject({
      channels: [],
      from: 0,
      leaves: kept.leaves,
      to: 2,
    });
  });

  it("draws the seconds a clip plays, from the canvas's start", () => {
    expect(soundStretches(clip({ offset: 1 }), sources, [1, 3], 10)).toEqual([
      {
        channels: CHANNELS,
        from: 1,
        left: 0,
        rate: 1000,
        reversed: false,
        to: 2,
        width: 20,
      },
    ]);
  });

  it("stops where the source ends", () => {
    const [stretch] = soundStretches(clip({ offset: 2 }), sources, [0, 4], 10);
    expect(stretch).toMatchObject({ from: 1, left: 0, to: 2, width: 20 });
  });

  it("draws a reversed clip's sound backwards, its end first", () => {
    const [stretch] = soundStretches(
      clip({ length: 2, offset: 1, reversed: true }),
      sources,
      [0, 1],
      10
    );
    // Its first beat plays the source's third backwards: seconds 1 to 1.5.
    expect(stretch).toMatchObject({
      from: 1,
      left: 0,
      reversed: true,
      to: 1.5,
      width: 10,
    });
  });

  it("draws a looped clip's sound again at each turn", () => {
    const stretches = soundStretches(
      clip({ length: 8, loop: [0, 4] }),
      sources,
      [0, 8],
      10
    );
    expect(
      stretches.map(({ from, left, to, width }) => [from, to, left, width])
    ).toEqual([
      [0, 2, 0, 40],
      [0, 2, 40, 40],
    ]);
  });

  it("marks each turn at its share of the clip, keeping its marks", () => {
    const host = document.createElement("div");
    markTurns(host, [0.25, 0.5, 0.75]);
    const first = host.firstElementChild;
    expect(
      [...host.children].map((mark) => (mark as HTMLElement).style.left)
    ).toEqual(["25%", "50%", "75%"]);
    markTurns(host, [0.5]);
    expect(host.children).toHaveLength(1);
    expect(host.firstElementChild).toBe(first);
    expect((first as HTMLElement).style.left).toBe("50%");
  });

  it("draws nothing for a clip with no sound", () => {
    expect(
      soundStretches(clip({ source: "keys" }), sources, [0, 4], 10)
    ).toEqual([]);
  });
});

describe("noteBars", () => {
  const notes = [
    { at: 0, length: 2, pitch: 60, velocity: 1 },
    { at: 2, length: 2, pitch: 64, velocity: 0.5 },
  ];

  it("spreads the notes over an octave at least, centred, from the canvas's start", () => {
    // 12 pitches, 57 to 68, rows of 10 px: 60 is the fourth from the bottom, 64 the eighth.
    expect(noteBars(notes, [1, 4], 10, 120)).toEqual([
      { height: 9, left: 0, top: 80, velocity: 1, width: 9 },
      { height: 9, left: 10, top: 40, velocity: 0.5, width: 19 },
    ]);
  });

  it("leaves out the notes outside what is drawn", () => {
    expect(noteBars(notes, [2.5, 4], 10, 120)).toHaveLength(1);
    expect(noteBars([], [0, 4], 10, 120)).toEqual([]);
  });
});

describe("drawnPast", () => {
  const wide = { left: 0, right: 1000, width: 1000 };
  const view = { left: 100, right: 300 };

  it("is how far a clip is drawn past the view, on the side it goes the least", () => {
    expect(drawnPast([0.05, 0.4], wide, view)).toBe(50);
    expect(drawnPast([0, 0.4], wide, view)).toBe(100);
  });

  it("is under 0 where some of what shows is blank, and has no end at the clip's own", () => {
    expect(drawnPast([0.15, 0.4], wide, view)).toBe(-50);
    expect(drawnPast([0, 1], wide, view)).toBe(Number.POSITIVE_INFINITY);
  });
});

/** Three clips of notes on a page, each drawn `px` a beat wide in a view 1000 px across. */
function drawnClips() {
  const ids = ["a", "b", "c"];
  const sequence = createSequence(
    {
      id: "song",
      kind: "clips",
      label: "Song",
      lanes: [{ id: "keys", label: "Keys" }],
      length: 32,
      step: 1,
    },
    {
      items: ids.map((id, index) =>
        clip({ id, lane: "keys", source: "chords", start: index * 4 })
      ),
    }
  );
  const played = createSources({
    initial: [
      {
        id: "chords",
        kind: "midi",
        length: 4,
        notes: [{ id: "n", lane: "60", length: 1, start: 0 }],
      },
    ],
    sequence,
  });
  const page = { px: 10 };
  const box = (left: number, width: number) =>
    ({ height: 40, left, right: left + width, width }) as DOMRect;
  const root = document.createElement("div");
  root.getBoundingClientRect = () => box(0, 1000);
  root.replaceChildren(
    ...ids.map((id) => {
      const element = document.createElement("div");
      element.setAttribute("data-clip-content", id);
      element.getBoundingClientRect = () => {
        const { length, start } = sequence
          .get()
          .find((item) => item.id === id) as Item;
        return box(start * page.px, length * page.px);
      };
      return element;
    })
  );
  document.body.replaceChildren(root);
  let zoomed: (() => void) | undefined;
  const look = {};
  const stop = bindClipContent(root, {
    sequence,
    sources: played,
    view: {
      look: () => look as never,
      subscribe: (listener) => {
        zoomed = () => listener({} as never);
        return () => undefined;
      },
    },
  });
  return {
    sequence,
    stop,
    zoom: (px: number) => {
      page.px = px;
      zoomed?.();
    },
  };
}

describe("bindClipContent", () => {
  /** The clips drawn since the last look, by id. */
  let drawn: string[] = [];
  /** A clock on which a clip takes 5 ms to draw, more than a frame gives a zoom's. */
  let clock = 0;
  const spies = [
    () => spyOn(performance, "now").mockImplementation(() => clock),
    () =>
      spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
        function context(this: HTMLCanvasElement) {
          return {
            clearRect: () => {
              clock += 5;
              const clipDrawn =
                this.parentElement?.getAttribute("data-clip-content");
              drawn.push(clipDrawn ?? "");
            },
            fillRect: () => undefined,
            scale: () => undefined,
            setTransform: () => undefined,
          } as never;
        }
      ),
  ];
  let held: { mockRestore: () => void }[] = [];
  let stop: (() => void) | undefined;

  /** What a frame draws. */
  const frame = async () => {
    drawn = [];
    await new Promise((resolve) => requestAnimationFrame(resolve));
    return drawn;
  };
  /** The clips on a page, drawn once what draws the sounds has loaded. */
  const start = async () => {
    await import("gl-waveform");
    held = spies.map((spy) => spy());
    const page = drawnClips();
    ({ stop } = page);
    await frame();
    await frame();
    return page;
  };

  afterEach(() => {
    stop?.();
    for (const spy of held) {
      spy.mockRestore();
    }
  });

  it("draws a zoom's clips as frames have room, each once, stretched meanwhile", async () => {
    const page = await start();
    expect(await frame()).toEqual([]);
    page.zoom(20);
    // The frame of the zoom lays the timeline out: the clips wait for the next.
    expect(await frame()).toEqual([]);
    expect(await frame()).toEqual(["a"]);
    expect(await frame()).toEqual(["b"]);
    // Zoomed again before the last had its turn: the one drawn the longest ago comes first.
    page.zoom(30);
    expect(await frame()).toEqual([]);
    expect(await frame()).toEqual(["c"]);
    expect(await frame()).toEqual(["a"]);
    expect(await frame()).toEqual(["b"]);
    expect(await frame()).toEqual([]);
  });

  it("draws every other frame at least, through a zoom that never rests", async () => {
    const page = await start();
    page.zoom(20);
    expect(await frame()).toEqual([]);
    page.zoom(21);
    expect(await frame()).toEqual(["a"]);
    page.zoom(22);
    expect(await frame()).toEqual([]);
    page.zoom(23);
    expect(await frame()).toEqual(["b"]);
  });

  it("draws a clip that was edited at once, before those a zoom made wait", async () => {
    const page = await start();
    page.zoom(20);
    page.sequence.edit([{ fields: { length: 2 }, id: "c", type: "set" }]);
    expect(await frame()).toEqual(["c"]);
    expect(await frame()).toEqual(["a"]);
    expect(await frame()).toEqual(["b"]);
  });

  it("draws nothing again for a view that moved with every clip drawn past what it shows", async () => {
    const page = await start();
    page.zoom(10);
    expect(await frame()).toEqual([]);
  });
});
