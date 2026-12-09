import { describe, expect, it } from "bun:test";
import { createModelAgent } from "@/models/agent";
import {
  clipOf,
  createEdits,
  createGuides,
  createScriptModel,
  cuesBy,
  cuesWith,
  edited,
  gainLineOf,
  stepsOf,
  tracksIn,
} from "@/registry/lib/editing/audio-editor";
import type { WaveformEdit } from "@/registry/primitives/waveform/core";

const louder: WaveformEdit = {
  db: 3,
  range: [1, 2.5],
  track: null,
  type: "gain",
};
const out: WaveformEdit = {
  curve: "cos",
  edge: "out",
  range: [2, 2.1],
  track: null,
  type: "fade",
};
const cut: WaveformEdit = {
  edge: "in",
  range: [0.5, 1],
  track: "Chime",
  type: "crossfade",
};

it("writes the edits of a sound as its script, and leaves another track's out", () => {
  expect(edited("audio('a.wav')", [louder, cut, out], null)).toBe(
    "audio('a.wav').gain(3, { at: 1, d: 1.5 }).fade(-0.1, { at: 2, curve: 'cos' })"
  );
  expect(edited("audio('a.wav')", [louder, cut], "Chime")).toBe(
    "audio('a.wav').crossfade({ at: 0.5, d: 0.5 })"
  );
});

it("writes a process of a stretch as audio.js's call over it, and moves no marker", () => {
  const edits = createEdits();
  const marker = { id: "m", time: 3 };
  edits.mark([marker]);
  const clean = {
    process: "declick",
    range: [1, 1.5],
    track: null,
    type: "process",
  } as const;
  edits.add(clean, 5);
  edits.add({ ...clean, process: "normalize", range: [0, 2] }, 5);
  expect(edited("a", edits.get(), null)).toBe(
    "a.declick({ at: 1, d: 0.5 }).normalize({ at: 0, d: 2 })"
  );
  expect(edits.markers()).toStrictEqual([marker]);
  expect(stepsOf({ edits }).map(({ words }) => words)).toStrictEqual([
    "Clicks taken out of 0:00.50",
    "Normalized 0:02.00",
  ]);
  const guides = createGuides(createEdits());
  guides.by("every");
  guides.mark({ ...clean, process: "repair" }, "pointer", null);
  expect(guides.get()).toStrictEqual([
    {
      label: "Rebuilt 0:00.50 from around it",
      range: [1, 1.5],
      type: "range",
    },
  ]);
});

it("writes a change of the whole sound as audio.js's call, and moves no marker", () => {
  const edits = createEdits();
  const marker = { id: "m", time: 3 };
  edits.mark([marker]);
  const whole = { range: [0, 5], track: null, type: "whole" } as const;
  edits.add(
    { ...whole, change: { rate: 22_050, type: "resample" }, label: "22.05kHz" },
    5
  );
  edits.add(
    { ...whole, change: { channels: 1, type: "remix" }, label: "Mono" },
    5
  );
  edits.add(
    {
      ...whole,
      change: { channels: [1, null], type: "remix" },
      label: "Right",
    },
    5
  );
  edits.add(
    { ...whole, change: { channel: 0, type: "phase" }, label: "Flip left" },
    5
  );
  expect(edited("a", edits.get(), null)).toBe(
    "a.resample(22050).remix(1).remix([1, null]).phase(180, { channel: 0 })"
  );
  expect(edits.markers()).toStrictEqual([marker]);
  expect(stepsOf({ edits }).map(({ words }) => words)).toStrictEqual([
    "22.05kHz",
    "Mono",
    "Right",
    "Flip left",
  ]);
  const guides = createGuides(createEdits());
  guides.by("every");
  guides.mark(
    { ...whole, change: { channels: 1, type: "remix" }, label: "Mono" },
    "pointer",
    null
  );
  expect(guides.get()).toStrictEqual([
    { label: "Mono", range: [0, 5], type: "range" },
  ]);
});

it("takes an edit back and makes it again", () => {
  const edits = createEdits();
  const seen: number[] = [];
  edits.subscribe(() => seen.push(edits.get().length));
  edits.add(louder);
  edits.add(out);
  edits.undo();
  expect(edits.get()).toStrictEqual([louder]);
  expect([edits.canUndo(), edits.canRedo()]).toStrictEqual([true, true]);
  edits.redo();
  edits.undo();
  edits.undo();
  expect(edits.canUndo()).toBe(false);
  edits.undo();
  expect(seen).toStrictEqual([1, 2, 1, 2, 1, 0]);
});

it("writes a move as what audio.js has for it", () => {
  const move = (way: { copy: boolean; over: boolean }) =>
    edited(
      "",
      [{ ...way, range: [1, 1.5], to: 3, track: null, type: "move" }],
      null
    );
  expect(move({ copy: false, over: false })).toBe(
    ".cut({ at: 1, d: 0.5, xfade: 0.01 }).paste(3, 0.01)"
  );
  expect(move({ copy: false, over: true })).toBe(
    ".move({ at: 1, d: 0.5, to: 3, xfade: 0.01 })"
  );
  expect(move({ copy: true, over: false })).toBe(
    ".copy({ at: 1, d: 0.5 }).paste(3, 0.01)"
  );
  expect(move({ copy: true, over: true })).toBe(
    ".copy({ at: 1, d: 0.5 }).paste(3).remove({ at: 3.5, d: 0.5 })"
  );
});

it("writes the gain line as one curve, the last one asked, till another edit is made over it", () => {
  const line = (...points: [number, number][]): WaveformEdit => ({
    points,
    range: [0, 8],
    track: null,
    type: "gain-line",
  });
  const first = line([1, 0]);
  const second = line([1, 0], [2.5, -6]);
  expect(edited("", [first, cut, second], null)).toBe(
    ".gain({ t: [1, 2.5], v: [0, -6] })"
  );
  expect(gainLineOf([first, second, cut], null)).toHaveLength(2);
  expect(edited("", [second, louder, first], null)).toBe(
    ".gain({ t: [1, 2.5], v: [0, -6] }).gain(3, { at: 1, d: 1.5 }).gain({ t: [1], v: [0] })"
  );
  expect(gainLineOf([second, louder], null)).toEqual([]);
  expect(edited("", [second, line()], null)).toBe("");
});

it("writes a cue moved as markers, and finds it where it was put", () => {
  const warp = (from: number, to: number, pins: readonly number[]) =>
    ({ from, pins, range: [0, 8], to, track: null, type: "warp" }) as const;
  expect(edited("", [warp(2, 2.4, [1, 3]), warp(4, 4.5, [])], null)).toBe(
    ".warp([[1, 1], [2, 2.4], [3, 3]]).warp([[4, 4.5]])"
  );
  const twice = [warp(2, 2.4, []), warp(2.4, 2.6, [])];
  expect(cuesWith([1, 2.61, 3], twice, null)).toEqual([1, 2.6, 3]);
  expect(cuesWith([1, 3], twice, null)).toEqual([1, 2.6, 3]);
  expect(cuesWith([1, 3], twice, "Chime")).toEqual([1, 3]);
  const taken: WaveformEdit = {
    edge: "in",
    range: [0, 1],
    track: null,
    type: "crossfade",
  };
  expect(cuesWith([1], [...twice, taken], null)).toEqual([1]);
});

it("writes a length as what audio.js has for each way", () => {
  const length = (mode: "speed" | "stretch" | "trim", to: number) =>
    edited(
      "",
      [{ mode, range: [1, 3], to, track: null, type: "length" }],
      null
    );
  expect(length("trim", 2)).toBe(".remove({ at: 2, d: 1, xfade: 0.01 })");
  expect(length("trim", 4)).toBe(".insert(1, { at: 3 })");
  expect(length("stretch", 4)).toBe(".stretch(1.5, { at: 1, d: 2 })");
  expect(length("speed", 5)).toBe(".speed(0.5, { at: 1, d: 2 })");
});

it("writes a box's level, its removal and its repair, a call for each box", () => {
  const box = { band: [999.6, 4000.2], range: [1, 2.5] } as const;
  const at = { boxes: [box], range: box.range, track: null };
  const other = { band: [100, 200], range: [3, 4] } as const;
  expect(
    edited("", [{ ...at, boxes: [box, other], db: 3, type: "band" }], null)
  ).toBe(
    ".spectral([1000, 4000], 3, { at: 1, d: 1.5 }).spectral([100, 200], 3, { at: 3, d: 1 })"
  );
  expect(
    edited(
      "",
      [
        { ...at, db: -6, type: "band" },
        { ...at, db: null, type: "band" },
        { ...at, type: "repair" },
      ],
      null
    )
  ).toBe(
    ".spectral([1000, 4000], -6, { at: 1, d: 1.5 }).spectral([1000, 4000], { at: 1, d: 1.5 }).repair([1000, 4000], { at: 1, d: 1.5 })"
  );
});

it("writes the ranges deleted from the last back, so each time holds", () => {
  const gone: WaveformEdit = {
    range: [1, 5],
    ranges: [
      [1, 2],
      [4, 5],
    ],
    track: null,
    type: "remove",
  };
  expect(edited("a", [gone], null)).toBe(
    "a.remove({ at: 4, d: 1, xfade: 0.01 }).remove({ at: 1, d: 1, xfade: 0.01 })"
  );
  expect(cuesWith([2], [{ ...louder, ...gone }], null)).toStrictEqual([2]);
});

it("writes a paste as the sound copied, put in from the last back, and a crop", () => {
  const ranges = [
    [1, 2],
    [4, 5],
  ] as const;
  const sound = clipOf({ ranges, track: null }, "b");
  expect(sound).toBe(
    "b.crop({ at: 1, d: 1 }).insert(b.crop({ at: 4, d: 1 }), { xfade: 0.01 })"
  );
  const clip = { ranges: [ranges[0]], track: null };
  const paste = {
    at: [0, 3],
    clip,
    range: [0, 3],
    sound: clipOf(clip, "b"),
    track: null,
    type: "paste",
  } as const;
  expect(edited("a", [paste], null)).toBe(
    "a.insert(b.crop({ at: 1, d: 1 }), { at: 3, xfade: 0.01 }).insert(b.crop({ at: 1, d: 1 }), { at: 0, xfade: 0.01 })"
  );
  expect(edited("a", [{ ...paste, at: [3], silence: 0.5 }], null)).toBe(
    "a.insert(0.5).insert(b.crop({ at: 1, d: 1 }), { at: 3, xfade: 0.01 })"
  );
  expect(
    edited("a", [{ range: [1, 3], track: null, type: "crop" }], null)
  ).toBe("a.crop({ at: 1, d: 2 })");
});

it("writes a level or a fade once for each range, and silence at a caret", () => {
  const also = [[5, 6]] as const;
  expect(
    edited(
      "a",
      [
        { also, db: -3, range: [1, 2], track: null, type: "gain" },
        {
          also,
          curve: "cos",
          edge: "out",
          range: [1, 2],
          track: null,
          type: "fade",
        },
        { mode: "trim", range: [3, 3], to: 4, track: null, type: "length" },
      ],
      null
    )
  ).toBe(
    "a.gain(-3, { at: 1, d: 1 }).gain(-3, { at: 5, d: 1 }).fade(-1, { at: 1, curve: 'cos' }).fade(-1, { at: 5, curve: 'cos' }).insert(1, { at: 3 })"
  );
});

it("holds the cues put and taken off by hand, which go with the sound and come back with an undo", () => {
  const edits = createEdits();
  const cue = (time: number, on: boolean) =>
    ({ on, range: [time, time], time, track: null, type: "cue" }) as const;
  const now = () => cuesBy([1, 4], edits.cues(), null);
  edits.add(cue(1, false));
  edits.add(cue(2, true));
  expect(now()).toEqual([2, 4]);
  // They change no sound.
  expect(edits.get()).toEqual([]);
  edits.add(
    { range: [0, 1], ranges: [[0, 1]], track: null, type: "remove" },
    5
  );
  expect(edits.cues().map(({ time }) => time)).toEqual([0, 1]);
  edits.undo();
  expect(now()).toEqual([2, 4]);
  // Put back where one was taken off: the one found is there again.
  edits.add(cue(1, true));
  edits.add(cue(2, false));
  expect(now()).toEqual([1, 4]);
  expect(cuesBy([1, 4], edits.cues(), "Drums")).toEqual([1, 4]);
});

it("makes an edit through several tracks in each", () => {
  const gone: WaveformEdit = {
    across: ["Chime", "Pan"],
    range: [1, 2],
    ranges: [[1, 2]],
    track: "Chime",
    type: "remove",
  };
  for (const track of ["Chime", "Pan"]) {
    expect(edited("a", [gone], track)).toBe(
      "a.remove({ at: 1, d: 1, xfade: 0.01 })"
    );
  }
  expect(edited("a", [gone], "Bell")).toBe("a");
});

it("carries a stretch into another track over what is there, and into a new one it makes", () => {
  const carried = {
    copy: false,
    into: "Pan",
    over: true,
    range: [1, 2],
    silence: 0,
    sound: "c",
    to: 4,
    track: "Chime",
    type: "move",
    under: 0.5,
  } as const;
  expect(edited("a", [carried], "Chime")).toBe(
    "a.remove({ at: 1, d: 1 }).insert(1, { at: 1 })"
  );
  expect(edited("b", [carried], "Pan")).toBe(
    "b.insert(c, { at: 4 }).remove({ at: 5, d: 0.5 })"
  );
  expect(edited("a", [{ ...carried, copy: true }], "Chime")).toBe("a");
  const made = { ...carried, into: "Track 3", made: true, under: 0 };
  expect(tracksIn({ Chime: "a" }, [made])).toEqual({
    Chime: "a",
    "Track 3": "c.insert(4, { at: 0 })",
  });
  // The track it made begins with it: it is not put in again.
  expect(edited("c.insert(4, { at: 0 })", [made], "Track 3")).toBe(
    "c.insert(4, { at: 0 })"
  );
});

it("puts a take in over what was there, after silence when it starts past the end", () => {
  const take = {
    range: [2, 3],
    silence: 0,
    sound: "t",
    track: null,
    type: "record",
    under: 0.5,
  } as const;
  expect(edited("a", [take], null)).toBe(
    "a.insert(t, { at: 2 }).remove({ at: 3, d: 0.5 })"
  );
  expect(edited("a", [{ ...take, silence: 1, under: 0 }], null)).toBe(
    "a.insert(1).insert(t, { at: 2 })"
  );
});

it("writes a pitch as audio.js's, over the range", () => {
  expect(
    edited(
      "a",
      [{ range: [1, 2.5], semitones: -3, track: null, type: "pitch" }],
      null
    )
  ).toBe("a.pitch(-3, { at: 1, d: 1.5 })");
});

it("writes a sound pasted from the system as audio.js's insert", () => {
  expect(
    edited(
      "a",
      [
        {
          name: "kick.wav",
          range: [2, 2],
          source: "blob:x",
          track: null,
          type: "insert",
        },
      ],
      null
    )
  ).toBe('a.insert(audio("blob:x"), { at: 2 })');
});

it("writes no sound from an address a script may not read, and quotes the one it may", () => {
  const insert = (source: string) =>
    edited(
      "a",
      [{ name: "x", range: [2, 2], source, track: null, type: "insert" }],
      null
    );
  expect(insert("javascript:alert(1)")).toBe("a");
  expect(insert("https://x.test/a.wav')).gain(-90")).toBe(
    'a.insert(audio("https://x.test/a.wav\')).gain(-90"), { at: 2 })'
  );
});

const quieter: WaveformEdit = {
  db: -6,
  range: [0, 1],
  track: null,
  type: "gain",
};
const marked = {
  channels: [Float32Array.of(0.5, 0.5, 1, 1)],
  cues: [],
  duration: 2,
  pauses: [],
};

describe("the marks over the sound", () => {
  it("are of an agent's edits, unless asked otherwise", () => {
    const guides = createGuides(createEdits());
    guides.mark(quieter, "pointer", marked);
    expect(guides.get()).toStrictEqual([]);
    guides.mark(quieter, "agent", marked);
    expect(guides.get().map(({ type }) => type)).toStrictEqual([
      "range",
      "level",
    ]);
    guides.by("off");
    guides.mark(quieter, "agent", marked);
    expect(guides.get()).toStrictEqual([]);
    guides.by("every");
    guides.mark(quieter, "pointer", marked);
    expect(guides.get()).toHaveLength(2);
  });

  it("measure the range in the track edited", () => {
    const guides = createGuides(createEdits());
    const tracks = [{ channels: [Float32Array.of(0.1, 0.1)], name: "bass" }];
    guides.mark({ ...quieter, track: "bass" }, "agent", { ...marked, tracks });
    const [, level] = guides.get();
    expect(level?.type === "level" && level.from).toBeCloseTo(-20, 1);
  });

  it("go with the next edit, an undo or a press", () => {
    const edits = createEdits();
    const guides = createGuides(edits);
    for (const leave of [() => edits.add(quieter), edits.undo, guides.clear]) {
      guides.mark(quieter, "agent", marked);
      leave();
      expect(guides.get()).toStrictEqual([]);
    }
  });
});

const removed: WaveformEdit = {
  range: [4, 5],
  ranges: [[4, 5]],
  track: null,
  type: "remove",
};

function make() {
  const edits = createEdits();
  edits.add(louder);
  edits.add(removed);
  const shown: (number | null)[] = [];
  const sound = {
    edits,
    point: (index: number | null) => {
      shown.push(index);
      return index !== null && index < edits.get().length;
    },
  };
  const script = createScriptModel(sound);
  const agent = createModelAgent({ allow: () => true });
  agent.register(script.model);
  const act = (action: string, ...args: unknown[]) =>
    agent.act({ steps: [{ action, args, ref: "Script" }] });
  const entry = () =>
    agent.snapshot().find(({ label }) => label === "Script") as Record<
      string,
      unknown
    >;
  return { act, edits, entry, script, shown, sound };
}

it("shows each edit as its step of the script, with its words", () => {
  const { sound } = make();
  const [first, second] = stepsOf(sound);
  expect(first).toMatchObject({
    call: ".gain(3, { at: 1, d: 1.5 })",
    words: "+3 dB",
  });
  expect(second?.call).toContain(".remove(");
  // The same step keeps its id while it is made.
  expect(stepsOf(sound)[0]?.id).toBe(first?.id as number);
});

it("is read by an agent, which points at a step and marks it over the sound", async () => {
  const { act, edits, entry, shown } = make();
  expect(entry()).toMatchObject({ pointed: null });
  expect((entry().steps as unknown[]).length).toBe(2);
  await act("point", 1);
  expect(entry().pointed).toBe(1);
  expect(shown.at(-1)).toBe(1);
  await act("clearPoint");
  expect(entry().pointed).toBeNull();
  expect(shown.at(-1)).toBeNull();
  expect((await act("point", 5)).error?.message).toContain("0 to 1");
  // An undo takes the step pointed at away.
  await act("point", 1);
  edits.undo();
  expect(entry().pointed).toBeNull();
});

it("takes back what the agent did, and keeps a hand's edits, as the history's buttons do", () => {
  const edits = createEdits();
  edits.add(louder, 8, "mouse");
  edits.add(out, 8, "agent");
  expect(edits.history.entries().map(({ source }) => source)).toEqual([
    "mouse",
    "agent",
  ]);
  edits.history.undoSource("agent");
  expect(edits.get()).toStrictEqual([louder]);
  edits.undo();
  expect(edits.get()).toStrictEqual([louder, out]);
});
