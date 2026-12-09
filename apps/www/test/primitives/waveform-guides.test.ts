import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import {
  type WaveformGuide,
  waveform,
} from "@/registry/primitives/waveform/core.ts";
import {
  type GuidePlace,
  guideRefused,
  guidesOf,
  marksOf,
  peakIn,
} from "@/registry/primitives/waveform/guides.ts";

/** A row 100 px high over 10 seconds, its levels to full scale, its frequencies to 1 kHz. */
const place = (asked: Partial<GuidePlace> = {}): GuidePlace => ({
  across: (time) => time / 10,
  deep: (hz) => 1 - hz / 1000,
  down: (level) => (1 - level) / 2,
  height: 100,
  spectral: false,
  ...asked,
});
const spectral = place({ spectral: true });

const kinds = (guide: WaveformGuide, where = place()) =>
  marksOf(guide, where).paths.map(({ kind }) => kind);
const words = (guide: WaveformGuide, where = place()) =>
  marksOf(guide, where).tags.map(({ text }) => text);

describe("what draws a guide", () => {
  it("draws a range as a bar, with its words", () => {
    const guide = { label: "noise", range: [1, 3], type: "range" } as const;
    expect(kinds(guide)).toStrictEqual(["bar"]);
    expect(marksOf(guide, place()).tags).toMatchObject([
      { text: "noise", x: 0.1 },
    ]);
  });

  it("draws a level either side of silence, and where it was", () => {
    expect(kinds({ db: -6, type: "level" })).toStrictEqual(["line", "line"]);
    expect(words({ db: -6, type: "level" })).toStrictEqual(["-6 dB"]);
    const moved = { db: -1, from: -4, type: "level" } as const;
    expect(kinds(moved)).toStrictEqual([
      "veil",
      "before",
      "veil",
      "before",
      "line",
      "line",
    ]);
    expect(words(moved)).toStrictEqual(["-4 dB → -1 dB, +3 dB"]);
  });

  it("draws a fade along its curve, what it takes off veiled", () => {
    const fade = { edge: "in", range: [0, 2], type: "fade" } as const;
    expect(kinds(fade)).toStrictEqual(["line", "line"]);
    expect(kinds({ ...fade, taken: true })).toStrictEqual([
      "veil",
      "line",
      "veil",
      "line",
    ]);
    expect(words({ ...fade, taken: true })).toStrictEqual(["in 2 s"]);
    const [line] = marksOf(fade, place()).paths;
    expect(line?.d.startsWith("M0.00000 0.5000")).toBe(true);
    expect(line?.d.endsWith("L0.20000 0.0000")).toBe(true);
  });

  it("veils what is cut, in time or in frequency", () => {
    expect(kinds({ range: [1, 2], type: "cut" })).toStrictEqual([
      "veil",
      "line",
      "line",
    ]);
    expect(words({ band: [0, 80], type: "cut" }, spectral)).toStrictEqual([
      "cut under 80 Hz",
    ]);
    expect(words({ band: [500, 1000], type: "cut" }, spectral)).toStrictEqual([
      "cut over 500 Hz",
    ]);
    expect(kinds({ band: [0, 80], type: "cut" })).toStrictEqual([]);
  });

  it("keeps the wave's marks and the spectrogram's apart", () => {
    const level = { db: -6, type: "level" } as const;
    const line = { hz: 440, type: "frequency" } as const;
    expect(kinds(level, spectral)).toStrictEqual([]);
    expect(kinds(line)).toStrictEqual([]);
    expect(kinds(line, spectral)).toStrictEqual(["before"]);
    expect(words(line, spectral)).toStrictEqual(["440 Hz"]);
  });

  it("draws the notes of a tune inside its band, the root's stronger", () => {
    const tune = {
      band: [200, 500],
      notes: [57, 60, 64, 69, 81],
      root: 57,
      type: "notes",
    } as const;
    expect(words(tune, { ...spectral, height: 400 })).toStrictEqual([
      "A3",
      "C4",
      "E4",
      "A4",
    ]);
    expect(kinds(tune, { ...spectral, height: 400 })).toStrictEqual([
      "line",
      "faint",
      "faint",
      "line",
    ]);
  });

  it("draws a pitch before and after, named where they are furthest apart", () => {
    const before = [
      [0, 200],
      [1, 0],
      [2, 200],
    ] as const;
    const after = [
      [0, 200],
      [1, 0],
      [2, 400],
    ] as const;
    const guide = { after, before, type: "pitch" } as const;
    const { paths, tags } = marksOf(guide, spectral);
    expect(paths[0]?.d.match(/M/g)).toHaveLength(2);
    expect(tags.map(({ text, x }) => [text, x])).toStrictEqual([
      ["before", 0.2],
      ["after", 0.2],
    ]);
    expect(words({ ...guide, after: before }, spectral)).toStrictEqual([
      "pitch kept",
    ]);
  });

  it("keeps its words at the window's edge while part of it shows, and is gone past it", () => {
    const zoomed = place({ across: (time) => (time - 4) / 2 });
    const over = { label: "take", type: "range" } as const;
    const [tag] = marksOf({ ...over, range: [1, 5] }, zoomed).tags;
    expect(tag?.x).toBe(0);
    expect(marksOf({ ...over, range: [1, 3] }, zoomed)).toStrictEqual({
      paths: [],
      tags: [],
    });
  });
});

describe("the guides of an edit", () => {
  const at = { range: [2, 4], track: null } as const;
  const types = (...given: Parameters<typeof guidesOf>) =>
    guidesOf(...given).map(({ type }) => type);

  it("says where a gain takes the peak", () => {
    const gain = { ...at, db: 3, type: "gain" } as const;
    expect(guidesOf(gain, { duration: 10, peak: -4 })[1]).toStrictEqual({
      db: -1,
      from: -4,
      range: [2, 4],
      type: "level",
    });
    expect(types(gain, { duration: 10 })).toStrictEqual(["range"]);
  });

  it("is over the sound it made", () => {
    const move = { copy: false, over: false, to: 6, type: "move" } as const;
    expect(guidesOf({ ...at, ...move }, { duration: 10 })[0]).toMatchObject({
      range: [6, 8],
    });
    const trim = { mode: "trim", to: 3, type: "length" } as const;
    expect(guidesOf({ ...at, ...trim }, { duration: 10 })).toMatchObject([
      { range: [2, 3], type: "range" },
      { time: 3, type: "time" },
    ]);
    const warp = { from: 3, pins: [2, 4], to: 3.5, type: "warp" } as const;
    expect(guidesOf({ ...at, ...warp }, { duration: 10 })).toMatchObject([
      { range: [2, 4] },
      { time: 3.5 },
    ]);
    expect(
      types({ ...at, edge: "in", type: "crossfade" }, { duration: 10 })
    ).toStrictEqual(["range", "fade", "fade"]);
  });

  it("marks each box, and what a removed one took", () => {
    const boxes = [
      { band: [100, 200], range: [1, 2] },
      { band: [300, 400], range: [3, 4] },
    ] as const;
    const edit = { ...at, boxes, db: null, type: "band" } as const;
    expect(types(edit, { duration: 10 })).toStrictEqual([
      "range",
      "cut",
      "range",
      "cut",
    ]);
  });

  it("is in the edit's track, and draws as any other", () => {
    const fade = { curve: "exp", edge: "out", type: "fade" } as const;
    const guides = guidesOf(
      { ...at, ...fade, track: "bass" },
      { duration: 10 }
    );
    expect(guides.every(({ track }) => track === "bass")).toBe(true);
    const room = { duration: 10, top: 22_050, tracks: ["bass"] };
    expect(guides.map((guide) => guideRefused(guide, room))).toStrictEqual([
      null,
      null,
    ]);
  });

  it("measures the peak of a range", () => {
    const sound = [Float32Array.of(1, 0.5, -0.5, 0)];
    expect(peakIn(sound, [1, 3], 4)).toBeCloseTo(-6.02, 2);
    expect(peakIn(sound, [3, 4], 4)).toBeNull();
  });
});

describe("the guides on the waveform", () => {
  /** An editor of 10 seconds with a guides part, its surface 200 px by 100. */
  const make = (options: Record<string, unknown> = {}) => {
    const reports: unknown[] = [];
    const view = mount(
      waveform,
      {
        channels: [new Float32Array(1000)],
        duration: 10,
        onGuidesChange: (guides: unknown, { source }: { source: string }) => {
          reports.push([source, guides]);
        },
        ...options,
      },
      '<root aria-label="Take"><control><guides/><input aria-label="Position"/></control></root>'
    );
    const part = document.querySelector(
      '[data-slot="waveform-guides"]'
    ) as HTMLElement;
    Object.defineProperty(part, "clientHeight", { value: 100 });
    Object.defineProperty(part, "clientWidth", { value: 200 });
    const agent = createAgent();
    const act = (...args: unknown[]) =>
      agent.act({ steps: [{ action: "setGuides", args, ref: "Take" }] });
    const read = () =>
      agent.snapshot().find(({ label }) => label === "Take") as unknown as {
        guides: unknown;
      };
    const shown = () =>
      [
        ...part.querySelectorAll<HTMLElement>('[data-slot="waveform-guide"]'),
      ].map(({ dataset }) => dataset.type);
    return { act, part, read, reports, shown, view };
  };
  const asked = [
    { label: "take", range: [1, 2], type: "range" },
    { db: -6, type: "level" },
  ];

  it("an agent shows them, reads them and takes them away", async () => {
    const { act, part, read, reports, shown, view } = make();
    try {
      expect(part.hidden).toBe(true);
      expect((await act(asked)).ok).toBe(true);
      expect(part.hidden).toBe(false);
      expect(shown()).toStrictEqual(["range", "level"]);
      expect(part.textContent).toBe("take-6 dB");
      expect(read().guides).toStrictEqual(asked);
      expect(reports).toStrictEqual([["agent", asked]]);
      await act([]);
      expect(shown()).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("says why one cannot be drawn", async () => {
    const { act, view } = make();
    try {
      const why = async (guide: object) =>
        (await act([guide])).error?.message ?? "";
      expect(await why({ type: "arrow" })).toContain("Types: box");
      expect(await why({ type: "range" })).toContain("needs range");
      expect(await why({ range: [8, 12], type: "range" })).toContain("inside");
      expect(await why({ hz: 90_000, type: "frequency" })).toContain("hertz");
      expect(await why({ db: 1, hz: 5, type: "level" })).toContain('"hz"');
      expect(await why({ time: 1, track: "bass", type: "time" })).toContain(
        "track"
      );
    } finally {
      view.unmount();
    }
  });

  it("is over the edited track's row, the one named, or every one", async () => {
    const tracks = ["drums", "bass"].map((name) => ({
      channels: [new Float32Array(1000)],
      name,
    }));
    const { act, part, view } = make({ tracks });
    try {
      const topsOf = async (guide: object) => {
        await act([{ time: 1, type: "time", ...guide }]);
        return [...part.querySelectorAll("svg")].map(({ style }) =>
          Number.parseFloat(style.top)
        );
      };
      const all = await topsOf({ every: true });
      expect(all).toHaveLength(2);
      expect(await topsOf({})).toStrictEqual(all.slice(0, 1));
      expect(await topsOf({ track: "bass" })).toStrictEqual(all.slice(1));
    } finally {
      view.unmount();
    }
  });
});
