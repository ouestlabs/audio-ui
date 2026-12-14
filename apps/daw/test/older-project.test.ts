import { describe, expect, test } from "bun:test";
import { fromOlderDocument, type OlderDocument } from "@/lib/daw/older-project";
import { sendId } from "@/lib/models/tracks";

const hero = (await Bun.file(
  `${import.meta.dir}/../public/demo/hero.audioui`
).json()) as { doc: OlderDocument };

describe("PRJ-011 a project of the previous version", () => {
  const { data, lost, mainVolume } = fromOlderDocument(hero.doc, new Map());

  test("its time is counted in beats at its tempo", () => {
    // 72 seconds at 80 BPM.
    expect(data.bpm).toBe(80);
    expect(data.length).toBe(96);
    expect(data.loop).toEqual({ end: 96, on: true, start: 0 });
    expect(data.markers).toEqual([
      { at: 0, name: "Intro" },
      { at: 16, name: "Verse" },
      { at: 48, name: "Chorus" },
      { at: 80, name: "Outro" },
    ]);
  });

  test("its tracks keep their devices, and their returns come after them", () => {
    expect(data.tracks.map((track) => [track.id, track.kind])).toEqual([
      ...hero.doc.tracks.map((track) => [track.id, track.kind ?? "audio"]),
      ["return-1", "return"],
    ]);
    expect(data.tracks[0]?.devices).toEqual(hero.doc.tracks[0]?.devices);
  });

  test("a track's mix and sends are its values, in dB", () => {
    const sending = hero.doc.tracks.findIndex((each) => each.sends);
    const older = hero.doc.tracks[sending];
    const track = data.tracks[sending];
    const gain = older?.sends?.["return-1"] ?? 0;
    expect(track?.values?.[sendId("return-1")]).toBeCloseTo(
      20 * Math.log10(gain),
      4
    );
    expect(track?.values?.volume).toBeCloseTo(
      20 * Math.log10(older?.mix?.gain ?? 1),
      4
    );
  });

  test("each clip's notes are a source of its own, in beats", () => {
    expect(data.clips).toHaveLength(hero.doc.clips.length);
    const pad = data.sources?.find((source) => source.id === "pad");
    // Six seconds at 80 BPM.
    expect(pad?.kind === "midi" ? pad.length : 0).toBe(8);
    expect(pad?.kind === "midi" ? pad.notes[0]?.lane : "").toBe("64");
  });

  test("a volume envelope is the track's automation, in dB over the song", () => {
    const organ = data.tracks.find((track) => track.id === "organ");
    expect(organ?.automation).toEqual(["volume"]);
    const first = data.points?.find((point) => point.lane === "organ/volume");
    expect(first?.start).toBe(0);
    expect(first?.value).toBeCloseTo(-60 + 66 * 0.772_727_272_727_272_7, 4);
  });

  test("what the models have no place for is said", () => {
    expect(lost).toContain("the main track's devices");
    expect(mainVolume).toBeLessThanOrEqual(6);
  });

  test("an audio clip plays its recording, decoded, at the song's tempo", () => {
    const doc: OlderDocument = {
      clips: [
        {
          gain: 0.5,
          id: "take",
          name: "Take",
          recording: "rec-1",
          sourceLength: 3,
          track: "vocal",
          value: { fadeIn: 0, fadeOut: 0, length: 3, offset: 1.5, start: 6 },
        },
      ],
      duration: 12,
      tempo: { beatUnit: 4, beatsPerBar: 4, bpm: 120 },
      tracks: [{ color: 1, id: "vocal", kind: "audio", name: "Vocal" }],
    };
    const channels = [new Float32Array(48_000 * 3)];
    const opened = fromOlderDocument(
      doc,
      new Map([["rec-1", { channels, name: "Take 1", rate: 48_000 }]])
    );
    expect(opened.data.clips).toEqual([
      {
        gain: expect.closeTo(-6.0206, 3),
        id: "take",
        lane: "vocal",
        length: 6,
        name: "Take",
        offset: 3,
        source: "rec-1",
        start: 12,
      },
    ]);
    expect(opened.data.sources).toEqual([
      {
        channels,
        id: "rec-1",
        kind: "audio",
        name: "Take 1",
        rate: 48_000,
        tempo: 120,
      },
    ]);
    expect(opened.data.tracks[0]?.color).toBe("orange");
    expect(opened.lost).not.toContain("a clip's own gain");
  });

  test("a clip of notes keeps its scale while on and its swing, in percent on steps of a beat", () => {
    const notes = (id: string, swing?: number) => ({
      id,
      name: id,
      notes: [{ id: "n", length: 0.5, pitch: 60, start: 0, velocity: 100 }],
      ...(swing === undefined
        ? {}
        : { swing: { amount: swing, division: 8 as const } }),
      sourceLength: 2,
      track: "keys",
      value: { fadeIn: 0, fadeOut: 0, length: 2, offset: 0, start: 0 },
    });
    const opened = fromOlderDocument(
      {
        clips: [
          {
            ...notes("lit", 0.6),
            scale: { name: "dorian", on: true, root: 2 },
          },
          { ...notes("out"), scale: { name: "major", on: false, root: 0 } },
        ],
        duration: 4,
        tempo: { beatUnit: 4, beatsPerBar: 4, bpm: 120 },
        tracks: [{ color: 1, id: "keys", kind: "midi", name: "Keys" }],
      },
      new Map()
    );
    const [lit, out] = opened.data.clips ?? [];
    expect(lit).toMatchObject({
      scale: { name: "dorian", root: 2 },
      swing: 60,
      swingStep: 0.5,
    });
    expect(out?.scale).toBeUndefined();
    expect(out?.swing).toBeUndefined();
    expect(opened.lost.join()).not.toContain("swing");
  });
});
