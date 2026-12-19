import { describe, expect, test } from "bun:test";
import { createArrangementSession } from "@/lib/arrangement-session";
import { addTrack, layScores, laySound } from "@/lib/daw/lay";
import { newProject } from "@/lib/daw/project";
import {
  isScoreFile,
  partInstrument,
  readScore,
  type Score,
  scoreSource,
} from "@/lib/daw/scores";
import { describeDevice } from "@/lib/device-library";
import { type ScorePart, writeMidiFile } from "@/lib/engine/files";
import { createDeviceChains } from "@/lib/models/chain";
import { DRUM_RACK_DEVICE } from "@/lib/models/chain/rack";

const part = (
  name: string,
  notes: [start: number, length: number][],
  extra: Partial<ScorePart> = {}
): ScorePart => ({
  drums: false,
  name,
  notes: notes.map(([start, length]) => ({
    length,
    pitch: 60,
    start,
    velocity: 0.5,
  })),
  ...extra,
});

/** A new project's session, with its device chains, as the workstation makes them. */
function sessionOf() {
  const session = createArrangementSession({
    context: () => null,
    data: newProject(),
    input: { start: () => Promise.reject(new Error("No input here.")) },
    notes: { start: () => Promise.reject(new Error("No notes here.")) },
  });
  const chains = createDeviceChains({
    describe: describeDevice,
    tracks: session.tracks,
  });
  return { chains, session };
}

const clipsOn = (
  { session }: ReturnType<typeof sessionOf>,
  track: string | undefined
) =>
  session.sequence
    .get()
    .filter((clip) => clip.lane === track)
    .map(({ length, name, start }) => ({ length, name, start }));

const trackNamed = ({ session }: ReturnType<typeof sessionOf>, name: string) =>
  session.tracks.get().find((track) => track.name === name);

describe("MID-008 MIDI files and scores", () => {
  test("a file is a score by its name or its type", () => {
    expect(isScoreFile({ name: "Song.mid", type: "" })).toBe(true);
    expect(isScoreFile({ name: "Song.MIDI", type: "" })).toBe(true);
    expect(isScoreFile({ name: "Lead.musicxml", type: "" })).toBe(true);
    expect(isScoreFile({ name: "Lead.mxl", type: "" })).toBe(true);
    expect(isScoreFile({ name: "Lead.xml", type: "" })).toBe(true);
    expect(isScoreFile({ name: "song", type: "audio/midi" })).toBe(true);
    expect(isScoreFile({ name: "Drums.wav", type: "audio/wav" })).toBe(false);
  });

  test("a part plays the instrument nearest its program: a drum rack for drums, the Pocket Synth with none", () => {
    expect(partInstrument(part("Drums", [], { drums: true }))).toBe(
      DRUM_RACK_DEVICE
    );
    expect(partInstrument(part("Lead", []))).toBe("audioui.pocket-synth");
    expect(partInstrument(part("Piano", [], { program: 0 }))).toBe(
      "audioui.electric-piano"
    );
    expect(partInstrument(part("Bass", [], { program: 33 }))).toBe(
      "audioui.mono-synth"
    );
    expect(partInstrument(part("Strings", [], { program: 48 }))).toBe(
      "audioui.string-machine"
    );
  });

  test("the notes stay in beats and the clip lasts whole bars", () => {
    const source = scoreSource(
      "notes",
      "Lead",
      [
        part("Lead", [
          [0, 1],
          [4.5, 0.5],
        ]),
        part("Bass", [[2, 2]]),
      ],
      4
    );
    expect(source.length).toBe(8);
    expect(source.notes.map((note) => [note.start, note.length])).toEqual([
      [0, 1],
      [4.5, 0.5],
      [2, 2],
    ]);
    expect(new Set(source.notes.map((note) => note.id)).size).toBe(3);
    expect(scoreSource("one", "One", [part("A", [[0, 4]])], 4).length).toBe(4);
  });

  test("a note struck at 0 still plays, as softly as MIDI can", () => {
    const silent = part("Lead", [[0, 1]]);
    const [note] = silent.notes;
    if (note) {
      note.velocity = 0;
    }
    expect(
      scoreSource("notes", "Lead", [silent], 4).notes[0]?.velocity
    ).toBeGreaterThan(0);
  });

  test("a MIDI file is read as a score named after it", async () => {
    const bytes = writeMidiFile(
      [
        { id: 1, length: 4, pitch: 60, start: 0, velocity: 0.8 },
        { id: 2, length: 4, pitch: 64, start: 4, velocity: 0.8 },
      ],
      { bpm: 120 }
    );
    const file = new File([bytes.buffer as ArrayBuffer], "Chords.mid", {
      type: "audio/midi",
    });
    const score = await readScore(file);
    expect(score?.name).toBe("Chords");
    expect(score?.parts).toHaveLength(1);
    expect(score?.parts[0]?.notes.map((note) => note.start)).toEqual([0, 1]);
  });

  test("a file that is no score reads as none", async () => {
    expect(await readScore(new File(["not midi"], "Broken.mid"))).toBeNull();
  });
});

describe("MID-008 laying scores", () => {
  const SONG: Score = {
    name: "Song",
    parts: [
      part("Keys", [[0, 4]], { program: 0 }),
      part(
        "Drums",
        [
          [0, 1],
          [5, 1],
        ],
        { drums: true }
      ),
    ],
  };
  const RIFF: Score = { name: "Riff", parts: [part("Lead", [[0, 2]])] };

  test("on the add-track button, a MIDI track for each part, with its instrument and its clip", () => {
    const made = sessionOf();
    layScores(made.session, made.chains, [SONG], { at: 0 });
    const keys = trackNamed(made, "Keys");
    const drums = trackNamed(made, "Drums");
    expect(keys?.kind).toBe("midi");
    expect(keys?.devices?.map((device) => device.device)).toEqual([
      "audioui.electric-piano",
    ]);
    expect(drums?.devices?.map((device) => device.device)).toEqual([
      DRUM_RACK_DEVICE,
    ]);
    expect(clipsOn(made, keys?.id)).toEqual([
      { length: 4, name: "Keys", start: 0 },
    ]);
    expect(clipsOn(made, drums?.id)).toEqual([
      { length: 8, name: "Drums", start: 0 },
    ]);
  });

  test("a drum part plays a whole kit, on the notes drums are written on, its ids none other has", () => {
    const made = sessionOf();
    layScores(made.session, made.chains, [SONG, SONG], { at: 0 });
    const pads = (name: string) =>
      trackNamed(made, name)?.devices?.[0]?.rack?.chains.map(
        (chain) => chain.pad?.note
      );
    expect(pads("Drums")).toEqual([36, 37, 38, 39, 42, 43, 46, 47, 49]);
    expect(pads("Drums 2")).toEqual(pads("Drums"));
    const ids = made.session.tracks
      .get()
      .flatMap((track) => track.devices ?? [])
      .flatMap((device) => [
        device.id,
        ...(device.rack?.chains.flatMap((chain) => [
          chain.id,
          ...chain.devices.map((each) => each.id),
        ]) ?? []),
      ]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("a file of one part names its track after the file, and the same file twice takes a second name", () => {
    const made = sessionOf();
    layScores(made.session, made.chains, [RIFF, RIFF], { at: 0 });
    expect(trackNamed(made, "Riff")?.kind).toBe("midi");
    expect(trackNamed(made, "Riff 2")?.kind).toBe("midi");
    expect(trackNamed(made, "Riff")?.devices?.[0]?.device).toBe(
      "audioui.pocket-synth"
    );
  });

  test("on a MIDI track, a clip of all its parts for each file, one after the other", () => {
    const made = sessionOf();
    layScores(made.session, made.chains, [SONG, RIFF], {
      at: 4,
      track: "track-1",
    });
    expect(clipsOn(made, "track-1")).toEqual([
      { length: 8, name: "Song", start: 4 },
      { length: 4, name: "Riff", start: 12 },
    ]);
    expect(trackNamed(made, "Keys")).toBeUndefined();
  });

  test("one drop is one step of undo, and the song grows to hold it", () => {
    const made = sessionOf();
    const before = made.session.tracks.get().length;
    layScores(made.session, made.chains, [SONG], { at: 254 });
    expect(made.session.meter.get().length).toBe(264);
    made.session.history.undo();
    expect(made.session.tracks.get()).toHaveLength(before);
    expect(made.session.sequence.get()).toHaveLength(0);
    expect(made.session.meter.get().length).toBe(256);
  });
});

describe("ARR-006 a sound on a track of its own", () => {
  test("takes a second name when a track has its file's", () => {
    const made = sessionOf();
    const track = addTrack(made.session, "3 Audio", "audio");
    expect(made.session.tracks.trackOf(track ?? "")?.name).toBe("3 Audio 2");
    const length = laySound(
      made.session,
      { channels: [new Float32Array(48_000)], name: "3 Audio" },
      track ?? "",
      0,
      48_000,
      { offset: 0, tempo: 120 }
    );
    // A second at 120 BPM.
    expect(length).toBe(2);
    expect(clipsOn(made, track)).toEqual([
      { length: 2, name: "3 Audio", start: 0 },
    ]);
  });

  test("a sound longer than the song is laid whole, the song grown to hold it", () => {
    const made = sessionOf();
    const track = addTrack(made.session, "Long", "audio");
    // Five minutes at 120 BPM: 600 beats, past the song's 256.
    const length = laySound(
      made.session,
      { channels: [new Float32Array(300 * 1000)], name: "Long" },
      track ?? "",
      0,
      1000,
      { offset: 0, tempo: 120 }
    );
    expect(length).toBe(600);
    expect(clipsOn(made, track)).toEqual([
      { length: 600, name: "Long", start: 0 },
    ]);
    expect(made.session.meter.get().length).toBeGreaterThanOrEqual(600);
  });
});
