import { describe, expect, test } from "bun:test";
import type { ParameterDescriptor } from "@/engine/device";
import { notesOfTrack } from "@/models/player/playback";
import { type AudioSource, keptOf, type MidiSource } from "@/models/sources";
import {
  type ArrangementData,
  createArrangementSession,
} from "@/registry/lib/arrangement/arrangement-session";

/** Two seconds at a thousand samples a second, counted at 120 bpm: four beats. */
const BEAT: AudioSource = {
  channels: [new Float32Array(2000)],
  id: "beat",
  kind: "audio",
  name: "Beat",
  rate: 1000,
  tempo: 120,
};
const CHORDS: MidiSource = {
  id: "chords",
  kind: "midi",
  length: 4,
  notes: [{ id: "c", lane: "60", length: 1, start: 0 }],
};
const VOLUME: ParameterDescriptor = {
  default: 0,
  id: "volume",
  label: "Volume",
  max: 6,
  min: -70,
  step: 0.1,
  unit: "dB",
};

const DATA: ArrangementData = {
  bpm: 100,
  clips: [
    { id: "beat-1", lane: "drums", length: 4, source: "beat", start: 0 },
    { id: "chords-1", lane: "keys", length: 4, source: "chords", start: 4 },
  ],
  length: 16,
  loop: { end: 8, on: true, start: 4 },
  markers: [{ at: 4, name: "Verse" }],
  points: [
    { id: "volume-1", lane: "drums/volume", length: 0, start: 0, value: -6 },
  ],
  sources: [BEAT, CHORDS],
  tracks: [
    { automation: ["volume"], id: "drums", name: "Drums" },
    { id: "keys", kind: "midi", name: "Keys" },
  ],
};

const sessionOf = (data: ArrangementData) =>
  createArrangementSession({
    context: () => null,
    data,
    input: { start: () => Promise.reject(new Error("No input here.")) },
    notes: { start: () => Promise.reject(new Error("No notes here.")) },
    parameters: [VOLUME],
  });

describe("createArrangementSession", () => {
  test("gives its data back as it was given", () => {
    const data = sessionOf(DATA).data();
    expect(data.length).toBe(16);
    expect(data.bpm).toBe(100);
    expect(data.loop).toEqual({ end: 8, on: true, start: 4 });
    expect(data.markers).toEqual([{ at: 4, name: "Verse" }]);
    expect(
      data.tracks.map(({ id, kind, name }) => ({ id, kind, name }))
    ).toEqual([
      { id: "drums", kind: undefined, name: "Drums" },
      { id: "keys", kind: "midi", name: "Keys" },
    ]);
    expect(
      data.clips?.map(({ id, lane, start }) => ({ id, lane, start }))
    ).toEqual([
      { id: "beat-1", lane: "drums", start: 0 },
      { id: "chords-1", lane: "keys", start: 4 },
    ]);
    expect(data.sources).toEqual([BEAT, CHORDS]);
    expect(data.points?.map(({ id, value }) => ({ id, value }))).toEqual([
      { id: "volume-1", value: -6 },
    ]);
  });

  test("a session made from the data it gave is the same arrangement", () => {
    const first = sessionOf(DATA);
    first.tracks.mute("keys");
    const again = sessionOf(first.data()).data();
    expect(again).toEqual(first.data());
  });

  test("a group folded in its data keeps its tracks, their takes and their clips (MIX-020)", () => {
    const data = sessionOf({
      ...DATA,
      tracks: [
        { folded: true, id: "band", kind: "group", name: "Band" },
        {
          group: "band",
          id: "drums",
          name: "Drums",
          takes: [{ id: "drums-take-1", name: "Take 1" }],
          takesShown: true,
        },
        { group: "band", id: "keys", kind: "midi", name: "Keys" },
      ],
    }).data();
    expect(data.tracks.map(({ group, id }) => ({ group, id }))).toEqual([
      { group: undefined, id: "band" },
      { group: "band", id: "drums" },
      { group: "band", id: "keys" },
    ]);
    expect(data.tracks[1]?.takes?.map(({ id }) => id)).toEqual([
      "drums-take-1",
    ]);
    expect(data.clips?.map(({ lane }) => lane)).toEqual(["drums", "keys"]);
  });

  test("an edit through one of its models is in its data, and one step of its history", () => {
    const session = sessionOf(DATA);
    session.clips.duplicate(["beat-1"]);
    expect(session.data().clips).toHaveLength(3);
    session.history.undo();
    expect(session.data().clips).toHaveLength(2);
  });

  test("CLP-025: a sound whose file is written is kept in it, now and in each step of undo, a change of no step", () => {
    const session = sessionOf(DATA);
    const before = BEAT.channels as readonly Float32Array[];
    const louder = [new Float32Array(2000).fill(0.5)];
    session.sources.setSound("beat", { channels: louder });
    const kept = keptOf(louder);
    session.keep(louder, kept);
    const now = session.sources.source("beat") as AudioSource;
    expect(now.kept).toBe(kept);
    expect(now).not.toHaveProperty("channels");
    // The sound before the edit is one an undo brings back: it is held too.
    expect(
      session.soundsHeld().map((each) => each.channels ?? each.kept)
    ).toEqual([before, kept]);
    session.history.undo();
    expect((session.sources.source("beat") as AudioSource).channels).toBe(
      before
    );
    session.history.redo();
    expect((session.sources.source("beat") as AudioSource).kept).toBe(kept);
    expect(session.history.canRedo()).toBe(false);
  });

  test("ARR-020: clips of notes joined are one clip of its own notes, as they sounded, one step", () => {
    const session = sessionOf(DATA);
    const heard = () => {
      const { clips = [], sources } = session.data();
      return { clips: clips.filter(({ lane }) => lane === "keys"), sources };
    };
    const played = () =>
      notesOfTrack(session.sequence.get(), "keys", session.sources);
    // Cut in two, its second half two semitones up, then a copy that loops, then one deactivated.
    session.clips.split(6, ["chords-1"]);
    const half = heard().clips.find(({ start }) => start === 6)?.id;
    session.clips.transpose(2, [half]);
    session.sequence.edit([
      {
        item: { lane: "keys", length: 6, source: "chords", start: 8 },
        type: "add",
      },
      {
        item: {
          lane: "keys",
          length: 2,
          muted: true,
          source: "chords",
          start: 14,
        },
        type: "add",
      },
    ]);
    session.clips.transpose(5, [
      heard().clips.find(({ start }) => start === 8)?.id,
    ]);
    const before = { ...heard(), played: played() };
    expect(before.played.map(({ pitch, start }) => [pitch, start])).toEqual([
      [60, 4],
      [65, 8],
      [65, 12],
    ]);
    session.selected.selectClips(before.clips.map(({ id }) => id));
    expect(session.clips.consolidate().ok).toBe(true);
    const [joined, ...others] = heard().clips;
    expect(others).toEqual([]);
    expect(joined).toMatchObject({ length: 12, start: 4 });
    expect(joined?.parts).toBeUndefined();
    expect(played()).toEqual(before.played);
    const source = session.sources.source(joined?.source);
    expect(source).toMatchObject({ kind: "midi", length: 12 });
    expect(
      (source as MidiSource).notes.map(({ lane, muted, start }) => [
        lane,
        start,
        muted ?? false,
      ])
    ).toEqual([
      ["60", 0, false],
      ["65", 4, false],
      ["65", 8, false],
      ["60", 10, true],
    ]);
    session.history.undo();
    expect({ ...heard(), played: played() }).toEqual(before);
  });

  test("ARR-020: a clip of notes saved in parts comes back as one of its own notes, no step of undo", () => {
    const part = { lane: "keys", length: 2, source: "chords" };
    const session = sessionOf({
      ...DATA,
      clips: [
        {
          id: "joined",
          lane: "keys",
          length: 5,
          name: "Chords",
          offset: 1,
          parts: [
            { ...part, id: "a", start: 0 },
            { ...part, id: "b", start: 2 },
            { ...part, id: "c", start: 4 },
          ],
          start: 4,
          transpose: 3,
        },
      ],
    });
    const [clip] = session.sequence.get();
    expect(clip).toMatchObject({ length: 5, start: 4, transpose: 3 });
    expect(clip?.parts).toBeUndefined();
    expect(clip?.offset).toBeUndefined();
    expect(session.sources.source(clip?.source)).toMatchObject({
      length: 5,
      notes: [
        { lane: "60", start: 1 },
        { lane: "60", start: 3 },
      ],
    });
    expect(session.history.undo()).toBeFalsy();
  });

  test("ARR-020: clips of sound joined play their parts, nothing rendered", () => {
    const session = sessionOf(DATA);
    session.clips.split(2, ["beat-1"]);
    session.selected.select(0, 4, ["Drums"]);
    session.clips.consolidate();
    const joined = session.sequence.get().find(({ lane }) => lane === "drums");
    expect(joined?.parts).toHaveLength(2);
    expect(session.sources.get()).toEqual([BEAT, CHORDS]);
  });

  test("a change of tempo is one step of its history", () => {
    const session = sessionOf(DATA);
    session.transport.tempo.set(140);
    expect(session.data().bpm).toBe(140);
    session.history.undo();
    expect(session.data().bpm).toBe(100);
    session.history.redo();
    expect(session.data().bpm).toBe(140);
  });

  test("CLP-006: a clip of sound laid down or cut is faded 4 ms at its edges, one of notes and the clips it was given not", () => {
    const session = sessionOf(DATA);
    // 4 ms at 100 bpm.
    const edge = (100 / 60) * 0.004;
    const clip = (id: string) =>
      session.sequence.get().find((each) => each.id === id);
    session.sequence.edit([
      {
        item: {
          id: "laid",
          lane: "drums",
          length: 4,
          source: "beat",
          start: 8,
        },
        type: "add",
      },
      {
        item: {
          id: "notes",
          lane: "keys",
          length: 4,
          source: "chords",
          start: 8,
        },
        type: "add",
      },
    ]);
    expect(clip("laid")?.fadeIn).toBeCloseTo(edge, 9);
    expect(clip("laid")?.fadeOut).toBeCloseTo(edge, 9);
    expect(clip("notes")?.fadeIn).toBeUndefined();
    expect(clip("beat-1")?.fadeIn).toBeUndefined();
    session.clips.split(2, ["beat-1"]);
    const [left, right] = session.sequence
      .get()
      .filter((each) => each.lane === "drums" && each.start < 4);
    expect(left?.fadeOut).toBeCloseTo(edge, 9);
    expect(right?.fadeIn).toBeCloseTo(edge, 9);
    session.history.undo();
    expect(clip("beat-1")?.fadeOut).toBeUndefined();
    expect(clip("laid")?.fadeIn).toBeCloseTo(edge, 9);
  });
});
