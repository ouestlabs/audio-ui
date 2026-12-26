import { describe, expect, it } from "bun:test";
import { createModelHistory } from "@/models/history";
import {
  clipOf,
  createCues,
  createGuides,
  cuesBy,
  cuesWarped,
  cuesWith,
  dropOf,
  edited,
  flippedIn,
  gainLineIn,
  gainLineOf,
  markersOf,
  pillsOf,
  rangeOfStep,
  settingsChange,
  stepEditOf,
  stepGuides,
  wordsOfEdit,
} from "@/registry/lib/editing/audio-editor";
import { createScriptDocument } from "@/registry/lib/editing/script-document";
import type { WaveformEdit } from "@/registry/primitives/waveform/core";

/** The steps of the chain a script's last sound is. */
const stepsIn = (text: string) => createScriptDocument({ text }).steps();

/** A cue put by hand at `time`. */
const cueAt = (time: number, on = true) =>
  ({ on, range: [time, time], time, track: null, type: "cue" }) as const;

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

it("writes a process of a stretch as audio.js's call over it, and moves no cue", () => {
  const cues = createCues();
  cues.cue(cueAt(3), "pointer");
  const clean = {
    process: "declick",
    range: [1, 1.5],
    track: null,
    type: "process",
  } as const;
  const leveled = { ...clean, process: "normalize", range: [0, 2] } as const;
  for (const made of [clean, leveled]) {
    cues.carry(made, 5, "pointer");
  }
  expect(edited("a", [clean, leveled], null)).toBe(
    "a.declick({ at: 1, d: 0.5 }).normalize({ at: 0, d: 2 })"
  );
  expect(cues.get().map(({ time }) => time)).toStrictEqual([3]);
  expect([clean, leveled].map(wordsOfEdit)).toStrictEqual([
    "Clicks taken out of 0:00.50",
    "Normalized 0:02.00",
  ]);
  const guides = createGuides(createCues());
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

it("writes a change of the whole sound as audio.js's call, and moves no cue", () => {
  const cues = createCues();
  cues.cue(cueAt(3), "pointer");
  const whole = { range: [0, 5], track: null, type: "whole" } as const;
  const made = [
    { ...whole, change: { rate: 22_050, type: "resample" }, label: "22.05kHz" },
    { ...whole, change: { channels: 1, type: "remix" }, label: "Mono" },
    {
      ...whole,
      change: { channels: [1, null], type: "remix" },
      label: "Right",
    },
    { ...whole, change: { channel: 0, type: "phase" }, label: "Flip left" },
  ] as const;
  for (const each of made) {
    cues.carry(each, 5, "pointer");
  }
  expect(edited("a", made, null)).toBe(
    "a.resample(22050).remix(1).remix([1, null]).phase(180, { channel: 0 })"
  );
  expect(cues.get().map(({ time }) => time)).toStrictEqual([3]);
  expect(made.map(wordsOfEdit)).toStrictEqual([
    "22.05kHz",
    "Mono",
    "Right",
    "Flip left",
  ]);
  const guides = createGuides(createCues());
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

it("carries the cues put by hand along in the step of the edit that moves them, which one undo takes back with the script's", () => {
  const script = createScriptDocument({ text: "audio('a.wav')" });
  const cues = createCues();
  script.history.track(cues);
  cues.cue(cueAt(3), "pointer");
  const gone: WaveformEdit = {
    range: [0, 1],
    ranges: [[0, 1]],
    track: null,
    type: "remove",
  };
  script.history.batch(() => {
    cues.carry(gone, 5, "pointer");
    return script.add(".remove({ at: 0, d: 1 })");
  });
  expect(cues.get().map(({ time }) => time)).toStrictEqual([2]);
  script.history.undo();
  expect([script.text(), cues.get().map(({ time }) => time)]).toStrictEqual([
    "audio('a.wav')",
    [3],
  ]);
  // The cue put is a step of its own.
  script.history.undo();
  expect(cues.get()).toStrictEqual([]);
  expect(script.history.canUndo()).toBe(false);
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
  const cues = createCues();
  const history = createModelHistory();
  history.track(cues);
  const now = () => cuesBy([1, 4], cues.get(), null);
  cues.cue(cueAt(1, false), "pointer");
  cues.cue(cueAt(2), "pointer");
  expect(now()).toEqual([2, 4]);
  cues.carry(
    { range: [0, 1], ranges: [[0, 1]], track: null, type: "remove" },
    5,
    "pointer"
  );
  expect(cues.get().map(({ time }) => time)).toEqual([0, 1]);
  history.undo();
  expect(now()).toEqual([2, 4]);
  // Put back where one was taken off: the one found is there again.
  cues.cue(cueAt(1), "pointer");
  cues.cue(cueAt(2, false), "pointer");
  expect(now()).toEqual([1, 4]);
  expect(cuesBy([1, 4], cues.get(), "Drums")).toEqual([1, 4]);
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
    const guides = createGuides(createCues());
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
    const guides = createGuides(createCues());
    const tracks = [{ channels: [Float32Array.of(0.1, 0.1)], name: "bass" }];
    guides.mark({ ...quieter, track: "bass" }, "agent", { ...marked, tracks });
    const [, level] = guides.get();
    expect(level?.type === "level" && level.from).toBeCloseTo(-20, 1);
  });

  it("go with the next change of the script, an undo or a press", () => {
    const script = createScriptDocument({ text: "audio('a.wav')" });
    const guides = createGuides(script);
    for (const leave of [
      () => script.add(".gain(-6, { at: 0, d: 1 })"),
      () => script.history.undo(),
      guides.clear,
    ]) {
      guides.mark(quieter, "agent", marked);
      leave();
      expect(guides.get()).toStrictEqual([]);
    }
  });
});

it("reads each step of the script as an edit to mark over the sound: its call, its words and its stretch", () => {
  const text =
    "audio('a.wav')\n  .gain(3, { at: 1, d: 1.5 })\n  .highpass(80)\n  // .fade(0.5)";
  const steps = stepsIn(text);
  expect(steps.map((step) => stepEditOf(step, text, 8))).toStrictEqual([
    {
      calls: ["gain(3, { at: 1, d: 1.5 })"],
      label: "Gain",
      range: [1, 2.5],
      track: null,
      type: "calls",
    },
    {
      calls: ["highpass(80)"],
      label: "Highpass",
      range: [0, 8],
      track: null,
      type: "calls",
    },
    // Turned off, it is read all the same.
    {
      calls: ["fade(0.5)"],
      label: "Fade",
      range: [0, 8],
      track: null,
      type: "calls",
    },
  ]);
  const [over] = stepsIn("audio().trim(-40, { at: 2, duration: 0.5 })");
  expect(over && rangeOfStep(over, 8)).toStrictEqual([2, 2.5]);
});

it("reads the gain line the last step draws, until a step runs after it", () => {
  expect(
    gainLineIn(stepsIn("audio().gain({ t: [1, 2.5], v: [0, -6] })"))
  ).toEqual([
    [1, 0],
    [2.5, -6],
  ]);
  expect(
    gainLineIn(stepsIn("audio().gain({ t: [1], v: [0] }).gain(3)"))
  ).toEqual([]);
  // A step turned off after it runs no more: the line is drawn.
  expect(
    gainLineIn(stepsIn("audio()\n  .gain({ t: [1], v: [0] })\n  // .gain(3)"))
  ).toEqual([[1, 0]]);
});

it("finds a cue where a warp of the steps moved it, and leaves those found alone after a step that moves the sound", () => {
  const warped = stepsIn("audio().warp([[2, 2.4]]).warp([[2.4, 2.6]])");
  expect(cuesWarped([1, 2.61, 3], warped)).toEqual([1, 2.6, 3]);
  expect(cuesWarped([1, 3], warped)).toEqual([1, 2.6, 3]);
  const moved = stepsIn("audio().warp([[2, 2.4]]).crossfade({ at: 0, d: 1 })");
  expect(cuesWarped([1], moved)).toEqual([1]);
});

describe("the markers of the mark() steps", () => {
  const placed = (
    markers: { label: string; time: number }[],
    regions: { at: number; duration: number; label: string }[] = []
  ) => ({ markers, regions });

  it("tell each marker audio.js placed by its step, the n-th in time the step that marks the n-th, in the steps' order", () => {
    const steps = stepsIn(
      "audio()\n  .mark(2, 'B')\n  .mark(1)\n  .mark({ at: 3, d: 1 }, 'Solo')\n  .remove({ at: 0, d: 0.5 })"
    );
    expect(
      markersOf(
        placed(
          [
            { label: "", time: 0.5 },
            { label: "B", time: 1.5 },
          ],
          [{ at: 2.5, duration: 1, label: "Solo" }]
        ),
        steps
      )
    ).toStrictEqual([
      { id: "marker-1", label: "B", time: 1.5 },
      { id: "marker-2", time: 0.5 },
      { id: "marker-3", label: "Solo", length: 1, time: 2.5 },
    ]);
  });

  it("tell a marker by the nearest step where they are not as many, and name those of a track by it", () => {
    const steps = stepsIn("audio()\n  .mark(1)\n  // .mark(2)\n  .mark(4)");
    // A step turned off marks nothing; one taken away by an edit after it is not drawn.
    expect(markersOf(placed([{ label: "", time: 3.9 }]), steps)).toStrictEqual([
      { id: "marker-2", time: 3.9 },
    ]);
    expect(
      markersOf(
        placed([{ label: "", time: 1 }]),
        stepsIn("audio().mark(1)"),
        "Drums"
      )
    ).toStrictEqual([{ id: "Drums/marker-1", time: 1, track: "Drums" }]);
  });
});

/** The chain of a script's last sound, as the reader reads it. */
const chainIn = (source: string) => {
  const reading = createScriptDocument({ text: source }).read();
  const sound = reading.ok ? reading.script.sounds.at(-1) : undefined;
  if (!sound) {
    throw new Error("The script has no sound");
  }
  return sound.chain;
};

describe("the pills of a chain", () => {
  const text =
    "audio('a.wav')\n  .highpass(80, { at: 1, d: 2 })\n  .gain(-6)\n  .mark(1, 'Here')\n  // Clean\n    .normalize(-1)\n  .gain({ t: [1, 2], v: [0, -6] })\n  // .write(audio('take-1.wav'), { at: 0.5 })\n  .write(audio('take-2.wav'), { at: 0.5 })\n  .remove({ at: 1, d: 1 })";

  it("say each step but the marks: a listed edit by its name and values, a gain line by its points, a take by its number, with the group it is in", () => {
    const pills = pillsOf(chainIn(text));
    expect(
      pills.map(({ face, group, index, step }) => [
        index,
        face.label,
        face.said,
        group,
        step.on,
      ])
    ).toStrictEqual([
      [0, "Highpass", "80Hz", null, true],
      [1, "Gain", "−6dB", null, true],
      [3, "Normalize", "−1dB", "Clean", true],
      [4, "Gain line", "2 points", null, true],
      [5, "Take", "1", null, false],
      [6, "Take", "2", null, true],
      [7, "Remove", "", null, true],
    ]);
  });

  it("land where they are let go, whatever became of the script since the press", () => {
    const document = createScriptDocument({
      text: "audio('a.wav')\n  .gain(-3)\n  .fade(0.5)\n  .trim()",
    });
    const row = () => pillsOf({ groups: [], steps: document.steps() });
    const names = () => document.steps().map(({ call }) => call.name);
    const drop = (from: number, landed: number, seen: ReturnType<typeof row>) =>
      dropOf({ from, landed }, seen, row());

    // Nothing changed: as the row was seen.
    expect(drop(0, 2, row())).toEqual({ place: 0, to: 2 });
    expect(drop(2, 0, row())).toEqual({ place: 2, to: 0 });
    expect(drop(0, 1, row())).toEqual({ place: 0, to: 1 });

    // The step dragged is elsewhere by now, taken back by an undo: it is still the one that moves.
    document.move(0, 1);
    let was = row();
    document.history.undo();
    expect(names()).toEqual(["gain", "fade", "trim"]);
    expect(drop(1, 2, was)).toEqual({ place: 0, to: 2 });
    // Let go where the undo put it, it stays.
    expect(drop(1, 0, was)).toBeNull();

    // The last step gone: dropped after it, it is the last.
    was = row();
    document.remove(2);
    expect(drop(0, 2, was)).toEqual({ place: 0, to: 1 });
    // The step it was dropped before gone: it goes before the one after.
    document.history.undo();
    was = row();
    document.remove(1);
    expect(drop(2, 1, was)).toBeNull();
    expect(drop(1, 0, was)).toBeNull();
  });

  it("write a step's settings again in place, its other arguments as they were", () => {
    const [first] = stepsIn(text);
    if (!first) {
      throw new Error("No step");
    }
    expect(settingsChange(first, text, [120, 4])).toStrictEqual({
      from: 18,
      insert: "highpass(120, 4, { at: 1, d: 2 })",
      to: 47,
    });
  });
});

it("reads which channels the steps flip, two flips none", () => {
  const steps = stepsIn(
    "audio().phase(180, { channel: 0 }).phase(180, { channel: 1 }).phase(180, { channel: 1 })"
  );
  expect([flippedIn(steps, 0), flippedIn(steps, 1)]).toEqual([true, false]);
});

it("takes back what the agent wrote, and keeps a hand's steps, as the history's buttons do", () => {
  const script = createScriptDocument({ text: "audio('a.wav')" });
  script.add(".gain(3)", { source: "pointer" });
  script.add(".fade(0.5)", { source: "agent" });
  expect(script.history.entries().map(({ source }) => source)).toEqual([
    "pointer",
    "agent",
  ]);
  script.history.undoSource("agent");
  expect(script.text()).toBe("audio('a.wav')\n  .gain(3)");
  script.history.undo();
  expect(script.text()).toBe("audio('a.wav')\n  .gain(3)\n  .fade(0.5)");
});

describe("what a step does, over the sound it takes", () => {
  /** The marks of the one step of `call`, over 6 s whose peak is -6 dB everywhere. */
  const marksOf = (
    call: string,
    planned: Parameters<typeof stepGuides>[1]["planned"] = null
  ) => {
    const [step] = stepsIn(`audio('a.wav').${call}`);
    if (!step) {
      throw new Error("no step");
    }
    return stepGuides(step, { duration: 6, peakOf: () => -6, planned });
  };

  it("draws a fade's ramps where audio.js puts them: in at the start, out at the end, a negative one an out, `at` placing it", () => {
    expect(marksOf("fade(1, 2, 'cos')")).toEqual([
      { curve: "cos", edge: "in", range: [0, 1], taken: true, type: "fade" },
      { curve: "cos", edge: "out", range: [4, 6], taken: true, type: "fade" },
    ]);
    expect(marksOf("fade(-0.5)")).toEqual([
      {
        curve: "linear",
        edge: "out",
        range: [5.5, 6],
        taken: true,
        type: "fade",
      },
    ]);
    expect(marksOf("fade(0.5, { at: 2, curve: 'exp' })")).toEqual([
      { curve: "exp", edge: "in", range: [2, 2.5], taken: true, type: "fade" },
    ]);
  });

  it("draws a gain or a normalize as the peak it was and the one it leaves, audio.js's planned gain held under its ceiling", () => {
    expect(marksOf("gain(-3)")).toEqual([{ db: -9, from: -6, type: "level" }]);
    expect(marksOf("gain(-3, { at: 1, d: 2 })")).toEqual([
      { db: -9, from: -6, range: [1, 3], type: "level" },
    ]);
    expect(marksOf("normalize(-1)", [["gain", { value: 5 }]])).toEqual([
      { db: -1, from: -6, type: "level" },
    ]);
    expect(
      marksOf("normalize(-14, 'lufs')", [
        ["gain", { value: 9 }],
        ["ceiling", { limit: -1 }],
      ])
    ).toEqual([{ db: -1, from: -6, type: "level" }]);
    // Silenced, a stretch goes.
    expect(marksOf("gain(-Infinity, { at: 1, d: 2 })")).toEqual([
      { range: [1, 3], type: "cut" },
    ]);
  });

  it("draws what a trim, a crop or a removal takes away", () => {
    expect(
      marksOf("trim(-40)", [["crop", { at: 0.5, duration: 4.5 }]])
    ).toEqual([
      { range: [0, 0.5], type: "cut" },
      { range: [5, 6], type: "cut" },
    ]);
    expect(marksOf("crop({ at: 1, d: 2 })")).toEqual([
      { range: [0, 1], type: "cut" },
      { range: [3, 6], type: "cut" },
    ]);
    expect(marksOf("remove({ at: 1, d: 0.5 })")).toEqual([
      { range: [1, 1.5], type: "cut" },
    ]);
  });

  it("marks any other step's stretch by its name and what it is set to", () => {
    expect(marksOf("highpass(80, { at: 1, d: 2 })")).toEqual([
      { label: "Highpass 80Hz", range: [1, 3], type: "range" },
    ]);
    // A trim audio.js has not planned is marked so too.
    expect(marksOf("trim(-40)")).toEqual([
      { label: "Trim silence −40dB", range: [0, 6], type: "range" },
    ]);
  });
});
