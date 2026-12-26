import { describe, expect, test } from "bun:test";
import type { SoundSamples } from "@/engine/sound";
import { createClipView } from "@/models/clip-view";
import { createModelHistory } from "@/models/history";
import { createSequence, type Item } from "@/models/sequence";
import {
  type AudioSource,
  type ClipSource,
  createSources,
  keepIn,
  keptOf,
} from "@/models/sources";
import {
  type ClipEngine,
  createClipEditor,
  edgesAfter,
  editorPropsOf,
  movedBy,
  namesOf,
  type Samples,
  type SoundKeeper,
} from "@/registry/lib/editing/clip-editor";
import type { WaveformAudition } from "@/registry/primitives/waveform/audition";
import type { WaveformEdit } from "@/registry/primitives/waveform/core";

/** Four seconds at a thousand samples a second, counted at 120 bpm: eight beats. */
const RATE = 1000;
const CHANNELS = [new Float32Array(4 * RATE)];
const BEAT: AudioSource = {
  channels: CHANNELS,
  id: "beat",
  kind: "audio",
  rate: RATE,
  tempo: 120,
};

/** A paste of what was copied with an edit. */
const PASTED =
  /insert\(audio\('beat\.wav'\)\.remove\([^)]*\)\.crop\(\{ at: 0, d: 1 \}\)/;
/** What a script's removes take off, in seconds. */
const REMOVED = /\.remove\(\{ at: [\d.]+, d: ([\d.]+)/g;

/** An engine that takes off what a script removes, and hears nothing: the scripts it was given kept. */
function fakeEngine(wait?: Promise<unknown>) {
  const scripts: string[] = [];
  const engine: ClipEngine = {
    audition: () => undefined,
    remove: () => undefined,
    render: async (script): Promise<Samples> => {
      scripts.push(script);
      await wait;
      const removed = [...script.matchAll(REMOVED)].reduce(
        (all, [, length]) => all + Number(length),
        0
      );
      return {
        channels: [new Float32Array(Math.round((4 - removed) * RATE))],
        rate: RATE,
      };
    },
    scrub: () => undefined,
  };
  return { engine, scripts };
}

/** The same engine, each script made once it is let through: `next()` lets the oldest one go, and waits for what follows it. */
function heldEngine() {
  const { engine, scripts } = fakeEngine();
  const waiting: (() => void)[] = [];
  const settled = () => new Promise((resolve) => setTimeout(resolve, 0));
  return {
    engine: {
      ...engine,
      render: async (script: string) => {
        await new Promise<void>((resolve) => waiting.push(resolve));
        return await engine.render(script);
      },
    },
    next: async () => {
      await settled();
      waiting.shift()?.();
      await settled();
    },
    scripts,
  };
}

const setup = (items?: Item[], keeper?: SoundKeeper) => {
  const sequence = createSequence(
    {
      id: "arrangement",
      kind: "clips",
      label: "Arrangement",
      lanes: [{ id: "drums", label: "Drums" }],
      length: 32,
      step: 0.25,
    },
    {
      items: items ?? [
        {
          id: "beat",
          lane: "drums",
          length: 8,
          name: "Beat",
          source: "beat",
          start: 0,
        },
      ],
    }
  );
  const history = createModelHistory();
  const sources = createSources({
    batch: history.batch,
    initial: [BEAT],
    sequence,
  });
  history.track(sequence);
  history.track(sources);
  const clipView = createClipView({ batch: history.batch, sequence, sources });
  const editor = createClipEditor({
    batch: history.batch,
    clipView,
    keeper,
    sequence,
    sources,
  });
  clipView.open("Beat");
  return { clipView, editor, history, sequence, sources };
};

const removed = (from: number, to: number) =>
  ({
    range: [from, to],
    ranges: [[from, to]],
    track: null,
    type: "remove",
  }) as WaveformEdit;

const samplesOf = (source: unknown) =>
  (source as AudioSource).channels?.[0]?.length;

describe("createClipEditor", () => {
  test("shows the audio clip shown's sound in seconds, the stretch it plays and what is found in it", () => {
    const { editor } = setup();
    expect(editor.sound()).toMatchObject({
      duration: 4,
      label: "Beat's sound",
      rate: RATE,
      window: [0, 4],
    });
    // Its beats at its tempo: two seconds at 120 BPM are four.
    expect(editor.sound()?.beats(2)).toBe(4);
  });

  test("an edit is made by the engine and written to the clip's sound, its edges following, one step", async () => {
    const { editor, history, sequence, sources } = setup();
    const { engine, scripts } = fakeEngine();
    editor.connect(engine);
    expect(await editor.ask(removed(1, 2), "agent")).toMatchObject({
      ok: true,
    });
    expect(scripts[0]).toContain(".remove({ at: 1, d: 1");
    // The sound is opened by name, its samples where the engine reads them.
    expect(scripts[0]).toStartWith("audio('beat.wav')");
    expect(editor.names["beat.wav"]?.channels).toBe(CHANNELS);
    expect(samplesOf(sources.source("beat"))).toBe(3 * RATE);
    expect(sources.source("beat")).toMatchObject({
      edits: [{ type: "remove" }],
    });
    // A second of its sound gone: two beats shorter.
    expect(sequence.get()[0]).toMatchObject({ length: 6, offset: 0 });
    expect(editor.sound()?.window).toEqual([0, 3]);
    // The next edit is made over the sound as it was first, with both.
    await editor.ask(removed(0, 1), "agent");
    expect(scripts[1]?.match(REMOVED)).toHaveLength(2);
    history.undo();
    expect(samplesOf(sources.source("beat"))).toBe(3 * RATE);
    history.undo();
    expect(samplesOf(sources.source("beat"))).toBe(4 * RATE);
    expect(sequence.get()[0]).toMatchObject({ length: 8 });
    expect(sources.source("beat")).not.toHaveProperty("edits");
  });

  test("a process of the engine's list is made over the selection, or what the clip plays, its edges scaled with what it lengthens, one step", async () => {
    const { editor, history, sequence, sources } = setup();
    const scripts: string[] = [];
    // A stretch of a second made twice as long: the sound a second longer.
    editor.connect({
      audition: () => undefined,
      remove: () => undefined,
      render: (script) => {
        scripts.push(script);
        const longer = script.includes(".stretch(2, { at: 1, d: 1 })") ? 1 : 0;
        return Promise.resolve({
          channels: [new Float32Array((4 + longer) * RATE)],
          rate: RATE,
        });
      },
      scrub: () => undefined,
    });
    editor.selected([1, 2]);
    expect(await editor.process("stretch", [2])).toMatchObject({ ok: true });
    expect(scripts[0]).toEndWith(".stretch(2, { at: 1, d: 1 })");
    expect(sources.source("beat")).toMatchObject({
      edits: [{ label: "Stretch 2×", type: "calls" }],
    });
    // Four seconds become five: the clip that played them all still does.
    expect(sequence.get()[0]).toMatchObject({ length: 10, offset: 0 });
    // With nothing selected, what the clip plays: at its first values.
    editor.selected(null);
    await editor.process("reverse");
    expect(scripts[1]).toEndWith(".reverse({ at: 0, d: 5 })");
    expect(sequence.get()[0]).toMatchObject({ length: 10 });
    expect(await editor.process("denoise")).toMatchObject({ ok: false });
    history.undo();
    history.undo();
    expect(sequence.get()[0]).toMatchObject({ length: 8 });
    expect(sources.source("beat")).not.toHaveProperty("edits");
  });

  test("a process that leaves the length moves nothing; one that changes it scales its stretch", () => {
    const edit = {
      calls: ["speed(2, { at: 1, d: 2 })"],
      label: "Speed 2×",
      range: [1, 3] as const,
      track: null,
      type: "calls" as const,
    };
    expect(movedBy(edit, 4, 4)).toBeNull();
    expect(movedBy(edit, 4, 3)).toMatchObject({
      mode: "stretch",
      range: [1, 3],
      to: 2,
      type: "length",
    });
  });

  test("a sound kept in a file is read once shown, an edit holds its samples until its file is written, and they are let go once it is not shown", async () => {
    const sequence = createSequence(
      {
        id: "arrangement",
        kind: "clips",
        label: "Arrangement",
        lanes: [{ id: "drums", label: "Drums" }],
        length: 32,
        step: 0.25,
      },
      {
        items: [
          {
            id: "beat",
            lane: "drums",
            length: 8,
            name: "Beat",
            source: "beat",
            start: 0,
          },
        ],
      }
    );
    const history = createModelHistory();
    const reads: string[] = [];
    const { channels: _channels, ...rest } = BEAT;
    const sources = createSources({
      batch: history.batch,
      initial: [{ ...rest, kept: keptOf(CHANNELS) }],
      load: (source) => {
        reads.push(source.id);
        return Promise.resolve(CHANNELS);
      },
      sequence,
    });
    history.track(sequence);
    history.track(sources);
    const clipView = createClipView({
      batch: history.batch,
      sequence,
      sources,
    });
    const editor = createClipEditor({
      batch: history.batch,
      clipView,
      sequence,
      sources,
    });
    clipView.open("Beat");
    // Shown, its samples are read: none drawn until they are in.
    expect(editor.sound()).toBeUndefined();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(editor.sound()?.channels).toBe(CHANNELS);
    expect(reads).toEqual(["beat"]);
    editor.connect(fakeEngine().engine);
    expect(await editor.ask(removed(1, 2), "agent")).toMatchObject({
      ok: true,
    });
    const edited = sources.source("beat") as AudioSource;
    expect(samplesOf(edited)).toBe(3 * RATE);
    expect(edited).not.toHaveProperty("kept");
    // Its file written, the edit is kept in it: shown, it is not read again.
    const made = edited.channels as readonly Float32Array[];
    history.rewrite(sources.id, (list) =>
      keepIn(list as readonly ClipSource[], made, keptOf(made))
    );
    expect(sources.source("beat")).not.toHaveProperty("channels");
    expect(editor.sound()?.channels).toBe(made);
    expect(reads).toEqual(["beat"]);
    // Shown no more, its samples are let go: shown again, they are read.
    clipView.close();
    clipView.open("Beat");
    expect(editor.sound()).toBeUndefined();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(reads).toEqual(["beat", "beat"]);
  });

  test("a sound another clip plays too is copied for the clip edited, in the same step", async () => {
    const { editor, history, sequence, sources } = setup([
      {
        id: "beat",
        lane: "drums",
        length: 8,
        name: "Beat",
        source: "beat",
        start: 0,
      },
      {
        id: "again",
        lane: "drums",
        length: 8,
        name: "Again",
        source: "beat",
        start: 8,
      },
    ]);
    editor.connect(fakeEngine().engine);
    await editor.ask(removed(3, 4), "keyboard");
    expect(sequence.get().map((item) => item.source)).toEqual([
      "beat-2",
      "beat",
    ]);
    expect(samplesOf(sources.source("beat"))).toBe(4 * RATE);
    history.undo();
    expect(sources.get()).toHaveLength(1);
  });

  test("without an engine an edit is refused, saying why, and nothing changes", async () => {
    const { editor, sources } = setup();
    expect(await editor.ask(removed(1, 2), "agent")).toMatchObject({
      error: expect.stringContaining("audio.js"),
      ok: false,
    });
    expect(samplesOf(sources.source("beat"))).toBe(4 * RATE);
  });

  test("a first sound the keeper keeps is let go between edits and read back for the next, heard once it is, and its name is no other sound's", async () => {
    const kept = new Map<string, SoundSamples>();
    const reads: string[] = [];
    const keeper: SoundKeeper = {
      frees: (name) => kept.has(name),
      has: (name) => kept.has(name),
      read: (name) => {
        reads.push(name);
        return Promise.resolve(kept.get(name) ?? null);
      },
    };
    const { editor, sources } = setup(undefined, keeper);
    const { engine, scripts } = fakeEngine();
    const heard: (WaveformAudition | null)[] = [];
    editor.connect({ ...engine, audition: (each) => heard.push(each) });
    await editor.ask(removed(1, 2), "agent");
    // Not kept yet, it stays.
    editor.letGo();
    const first = editor.names["beat.wav"];
    expect(first?.channels).toBe(CHANNELS);
    expect(namesOf(sources.source("beat") as AudioSource)).toEqual([
      "beat.wav",
    ]);
    kept.set("beat.wav", first as SoundSamples);
    editor.letGo();
    expect("beat.wav" in editor.names).toBe(false);
    // An edit heard as it is made waits for it, then plays.
    const stretch: WaveformAudition = {
      edit: removed(0, 1),
      range: [0, 1],
      time: 0,
      track: null,
    };
    editor.audition(stretch);
    expect(heard).toEqual([]);
    await Bun.sleep(0);
    expect(heard).toEqual([stretch]);
    expect("beat.wav" in editor.names).toBe(true);
    editor.audition(null);
    expect("beat.wav" in editor.names).toBe(false);
    // The next edit reads it back, and lets it go once made.
    expect(await editor.ask(removed(0, 1), "agent")).toMatchObject({
      ok: true,
    });
    expect(reads).toEqual(["beat.wav", "beat.wav"]);
    expect(scripts[1]?.match(REMOVED)).toHaveLength(2);
    expect("beat.wav" in editor.names).toBe(false);
    // Another editor, its names empty as after a reload: a sound never edited is given a name the keeper does not keep.
    const fresh = setup(undefined, keeper);
    fresh.editor.connect(fakeEngine().engine);
    await fresh.editor.ask(removed(1, 2), "agent");
    expect(fresh.sources.source("beat")).toMatchObject({
      base: "audio('beat-2.wav')",
    });
  });

  test("a paste puts in what was copied, as the sound was then", async () => {
    const { editor } = setup();
    const { engine, scripts } = fakeEngine();
    editor.connect(engine);
    const paste = {
      at: [3],
      clip: { ranges: [[0, 1]], track: null },
      range: [3, 3],
      track: null,
      type: "paste",
    } as WaveformEdit;
    expect(await editor.ask(paste, "agent")).toMatchObject({ ok: false });
    editor.copied({ ranges: [[0, 1]], track: null });
    await editor.ask(paste, "agent");
    expect(scripts[0]).toContain(".crop({ at: 0, d: 1 })");
    expect(scripts[0]).toContain(".insert(audio('beat.wav')");
  });

  test("a copy asked while an edit is made takes the sound that edit leaves, and gives way to a later one", async () => {
    const { editor } = setup();
    const { engine, scripts } = fakeEngine();
    editor.connect(engine);
    const paste = {
      at: [2],
      clip: { ranges: [[0, 1]], track: null },
      range: [2, 2],
      track: null,
      type: "paste",
    } as WaveformEdit;
    // The waveform draws the edit already: what is copied is a stretch of the sound with it.
    const made = editor.ask(removed(1, 2), "keyboard");
    editor.copied({ ranges: [[0, 1]], track: null });
    await Promise.all([made, editor.ask(paste, "keyboard")]);
    expect(scripts[1]).toMatch(PASTED);
    const next = editor.ask(removed(0, 0.5), "keyboard");
    editor.copied({ ranges: [[0, 1]], track: null });
    editor.copied(null);
    await next;
    expect(await editor.ask(paste, "keyboard")).toEqual({
      error: "Nothing was copied to paste.",
      ok: false,
    });
  });

  test("an edit refused says why, and the sound is given again for the waveform to draw it in place of the edit", async () => {
    const { editor } = setup();
    const { engine } = fakeEngine();
    editor.connect({ ...engine, render: () => Promise.resolve(null) });
    const said: string[] = [];
    const { onEdit } = editorPropsOf(editor, (why) => said.push(why));
    const before = editor.sound();
    onEdit(removed(0, 4), { source: "keyboard" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(said).toEqual(["The engine made nothing of that edit."]);
    const after = editor.sound();
    expect(after?.channels[0]).not.toBe(before?.channels[0]);
    expect(after).toEqual(before as typeof after);
    // Made, it says nothing, and what was said goes.
    editor.connect(engine);
    onEdit(removed(1, 2), { source: "keyboard" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(said.at(-1)).toBe("");
  });

  test("an edit of a sound that changed while it was made is dropped", async () => {
    const { clipView, editor, sources } = setup([
      {
        id: "beat",
        lane: "drums",
        length: 8,
        name: "Beat",
        source: "beat",
        start: 0,
      },
      {
        id: "again",
        lane: "drums",
        length: 8,
        name: "Again",
        source: "beat",
        start: 8,
      },
    ]);
    const { promise: waiting, resolve: release } = Promise.withResolvers();
    editor.connect(fakeEngine(waiting).engine);
    const asked = editor.ask(removed(1, 2), "agent");
    const after = editor.ask(removed(0, 1), "agent");
    expect(editor.making()).toBe(true);
    clipView.open("Again");
    release(undefined);
    expect(await asked).toMatchObject({ ok: false });
    // The one asked after it was of the first clip too.
    expect(await after).toMatchObject({ ok: false });
    expect(editor.making()).toBe(false);
    expect(samplesOf(sources.source("beat"))).toBe(4 * RATE);
  });

  test("edits asked while another is made are made after it, in turn, each its own step", async () => {
    const { editor, history, sources } = setup();
    const { engine, next, scripts } = heldEngine();
    editor.connect(engine);
    const first = editor.ask(removed(3, 4), "pointer");
    // The picture draws the first already: what is asked on it is of the sound it leaves.
    const second = editor.ask(removed(0, 1), "pointer");
    const third = editor.process("reverse");
    await next();
    expect(await first).toMatchObject({ ok: true });
    expect(samplesOf(sources.source("beat"))).toBe(3 * RATE);
    expect(editor.making()).toBe(true);
    await next();
    expect(await second).toMatchObject({ ok: true });
    await next();
    expect(await third).toMatchObject({ ok: true });
    expect(editor.making()).toBe(false);
    expect(scripts[1]?.match(REMOVED)).toHaveLength(2);
    // A process is over what the clip plays once its turn comes.
    expect(scripts[2]).toEndWith(".reverse({ at: 0, d: 2 })");
    expect(samplesOf(sources.source("beat"))).toBe(2 * RATE);
    history.undo();
    history.undo();
    expect(samplesOf(sources.source("beat"))).toBe(3 * RATE);
    history.undo();
    expect(samplesOf(sources.source("beat"))).toBe(4 * RATE);
  });

  test("a cue put while an edit is made is put once it is, and drops nothing", async () => {
    const { editor, sources } = setup();
    const { engine, next } = heldEngine();
    editor.connect(engine);
    const cut = editor.ask(removed(0, 1), "pointer");
    const cue = editor.ask(
      { on: true, range: [1.5, 1.5], time: 1.5, track: null, type: "cue" },
      "pointer"
    );
    await next();
    expect([await cut, await cue]).toMatchObject([{ ok: true }, { ok: true }]);
    expect(samplesOf(sources.source("beat"))).toBe(3 * RATE);
    expect(editor.sound()?.cues).toContain(1.5);
  });

  test("an edit is kept when the file of the sound it is of is written while it is made", async () => {
    const { editor, history, sources } = setup();
    const { engine, next } = heldEngine();
    editor.connect(engine);
    const cut = editor.ask(removed(0, 1), "pointer");
    history.rewrite(sources.id, (list) =>
      keepIn(list as readonly ClipSource[], CHANNELS, keptOf(CHANNELS))
    );
    await next();
    expect(await cut).toMatchObject({ ok: true });
    expect(samplesOf(sources.source("beat"))).toBe(3 * RATE);
  });

  test("a clip trimmed while an edit is made stays trimmed, on the same moments", async () => {
    const { editor, sequence } = setup();
    const { engine, next } = heldEngine();
    editor.connect(engine);
    const cut = editor.ask(removed(3, 4), "pointer");
    sequence.edit([{ fields: { length: 4 }, id: "beat", type: "set" }]);
    await next();
    expect(await cut).toMatchObject({ ok: true });
    expect(sequence.get()[0]).toMatchObject({ length: 4 });
  });

  test("an edit that could not be made takes those asked after it with it, and the next is made", async () => {
    const { editor, sources } = setup();
    const { engine, scripts } = fakeEngine();
    const failing: { now: boolean } = { now: true };
    editor.connect({
      ...engine,
      render: (script) =>
        failing.now
          ? Promise.reject(new Error("Not made."))
          : engine.render(script),
    });
    const refused = await Promise.all([
      editor.ask(removed(3, 4), "pointer"),
      editor.ask(removed(0, 1), "pointer"),
    ]);
    expect(refused).toMatchObject([
      { error: "The engine made nothing of that edit.", ok: false },
      {
        error: "The edit asked before it was not made: ask it again.",
        ok: false,
      },
    ]);
    expect(editor.making()).toBe(false);
    failing.now = false;
    expect(await editor.ask(removed(0, 1), "pointer")).toMatchObject({
      ok: true,
    });
    expect(scripts).toHaveLength(1);
    expect(samplesOf(sources.source("beat"))).toBe(3 * RATE);
  });

  test("a cue put by hand changes no sample, and is one step", async () => {
    const { editor, history, sources } = setup();
    const { engine, scripts } = fakeEngine();
    editor.connect(engine);
    await editor.ask(
      { on: true, range: [1.5, 1.5], time: 1.5, track: null, type: "cue" },
      "mouse"
    );
    expect(scripts).toHaveLength(0);
    expect(editor.sound()?.cues).toContain(1.5);
    history.undo();
    expect(sources.source("beat")).not.toHaveProperty("cues");
  });

  test("a gain line drawn is shown while it is the last edit", async () => {
    const { editor } = setup();
    editor.connect(fakeEngine().engine);
    const points = [
      [0, 0],
      [2, -6],
    ] as const;
    await editor.ask(
      { points, range: [0, 4], track: null, type: "gain-line" },
      "agent"
    );
    expect(editor.sound()?.gainLine).toEqual(points);
  });

  test("a clip's edges stay on the same moments of its sound", () => {
    const clip = { length: 4, offset: 4 };
    // Before its stretch, a second gone: it starts two beats sooner in its sound.
    expect(edgesAfter(clip, 120, removed(0, 1), 3, 0.25)).toEqual({
      length: 4,
      offset: 2,
    });
    // Within it: two beats shorter.
    expect(edgesAfter(clip, 120, removed(2.5, 3), 3.5, 0.25)).toEqual({
      length: 3,
      offset: 4,
    });
    // All of it: a step long.
    expect(edgesAfter(clip, 120, removed(2, 4), 2, 0.25)).toEqual({
      length: 0.25,
      offset: 4,
    });
  });
});
