import { describe, expect, test } from "bun:test";
import { Window } from "happy-dom";
import type { ArrangementData } from "@/lib/arrangement-session";
import {
  type DawprojectSound,
  exportDawproject,
  importDawproject,
  readDawproject,
  writeDawproject,
} from "@/lib/daw/dawproject";
import { deviceAt } from "@/lib/daw/project";
import type { AudioSource } from "@/lib/models/sources";
import { sendId } from "@/lib/models/tracks";
import { wavContext } from "./wav-context";

const window = new Window();
const parse = (xml: string) =>
  new window.DOMParser().parseFromString(
    xml,
    "application/xml"
  ) as unknown as Document;

/** A second of a sound at 48 kHz, counted at 100 bpm: 1.667 beats. */
const KICK: AudioSource = {
  channels: [
    Float32Array.from({ length: 48_000 }, (_, at) => Math.sin(at / 20) * 0.5),
  ],
  id: "kick",
  kind: "audio",
  name: "Kick",
  rate: 48_000,
  tempo: 100,
};

const compressor = {
  ...deviceAt("device-2", "audioui.compressor"),
  state: {
    ...deviceAt("device-2", "audioui.compressor").state,
    ratio: 6,
    thresholdDb: -24,
  },
};

const SONG: ArrangementData = {
  bpm: 100,
  clips: [
    {
      fadeIn: 0.5,
      id: "kick-1",
      lane: "drums",
      length: 1,
      name: "Kick",
      offset: 0.25,
      source: "kick",
      start: 4,
    },
    {
      color: "blue",
      id: "keys-1",
      lane: "keys",
      length: 8,
      muted: true,
      name: "Chords",
      source: "chords",
      start: 0,
    },
  ],
  length: 256,
  loop: { end: 16, on: true, start: 0 },
  markers: [{ at: 16, name: "Verse" }],
  points: [
    { id: "p-1", lane: "drums/volume", length: 0, start: 0, value: -12 },
    { id: "p-2", lane: "drums/volume", length: 0, start: 8, value: 0 },
    { id: "p-3", lane: "keys/pan", length: 0, start: 4, value: -25 },
    {
      id: "p-4",
      lane: `drums/${sendId("reverb")}`,
      length: 0,
      start: 2,
      value: -6,
    },
  ],
  signatures: [
    { at: 0, beatsPerBar: 4, beatUnit: 4 },
    { at: 64, beatsPerBar: 3, beatUnit: 4 },
  ],
  sources: [
    KICK,
    {
      id: "chords",
      kind: "midi",
      length: 4,
      name: "Chords",
      notes: [
        { id: "n-1", lane: "60", length: 2, start: 0, velocity: 0.75 },
        { id: "n-2", lane: "64", length: 2, start: 2, velocity: 0.5 },
      ],
    },
  ],
  tempi: [{ at: 32, bpm: 140, ramp: true }],
  tracks: [
    { id: "band", kind: "group", name: "Band" },
    {
      color: "#123456",
      devices: [deviceAt("device-1", "audioui.pocket-synth"), compressor],
      group: "band",
      id: "keys",
      kind: "midi",
      name: "Keys",
      values: { pan: 25, volume: -6 },
    },
    {
      id: "drums",
      muted: true,
      name: "Drums",
      soloed: true,
      values: { [sendId("reverb")]: -12, volume: -3 },
    },
    {
      devices: [deviceAt("device-3", "audioui.reverb")],
      id: "reverb",
      kind: "return",
      name: "Reverb",
      preFader: true,
    },
  ],
};

const SOUNDS = new Map<string, DawprojectSound>([
  ["kick", { channels: 1, file: "Kick.wav", length: 1, rate: 48_000 }],
]);

const roundTrip = () => {
  const written = writeDawproject(SONG, -3, SOUNDS);
  return { read: readDawproject(parse(written.project)), written };
};
const trackNamed = (data: ArrangementData, name: string) =>
  data.tracks.find((track) => track.name === name);

describe("PRJ-008 DAWproject", () => {
  test("the tracks come back in their groups, with their kind, colour, mix and sends", () => {
    const { data, mainVolume } = roundTrip().read;
    expect(data.tracks.map((track) => [track.name, track.kind])).toEqual([
      ["Band", "group"],
      ["Keys", "midi"],
      ["Drums", "audio"],
      ["Reverb", "return"],
    ]);
    const band = trackNamed(data, "Band");
    const keys = trackNamed(data, "Keys");
    const drums = trackNamed(data, "Drums");
    const reverb = trackNamed(data, "Reverb");
    expect(keys?.group).toBe(band?.id);
    expect(keys?.color).toBe("#123456");
    expect(keys?.values).toEqual({ pan: 25, volume: -6 });
    expect(drums?.muted).toBe(true);
    expect(drums?.soloed).toBe(true);
    expect(drums?.values).toEqual({
      pan: 0,
      [sendId(reverb?.id ?? "")]: -12,
      volume: -3,
    });
    expect(mainVolume).toBe(-3);
  });

  test("MIX-007: a return sent before the fader writes its sends as pre, and comes back so", () => {
    const { read, written } = roundTrip();
    expect(written.project).toContain('type="pre"');
    expect(trackNamed(read.data, "Reverb")?.preFader).toBe(true);
  });

  test("the four devices the format describes come back with their settings; the others are said", () => {
    const { read, written } = roundTrip();
    const keys = trackNamed(read.data, "Keys");
    const back = keys?.devices?.find(
      (device) => device.device === "audioui.compressor"
    );
    expect(back?.state.ratio).toBe(6);
    expect(back?.state.thresholdDb).toBe(-24);
    // The synth is no device of the format: the track gets a new MIDI track's.
    expect(keys?.devices?.[0]?.device).toBe("audioui.pocket-synth");
    expect(written.report).toContain("Keys: Pocket Synth left out");
    expect(written.report).toContain("Reverb: Reverb left out");
    expect(written.report).toContain("The loop left out: the format has none");
  });

  test("clips come back where they lay, in beats, with their fades, offset, colour and switch", () => {
    const { data } = roundTrip().read;
    const drums = trackNamed(data, "Drums");
    const keys = trackNamed(data, "Keys");
    const [kick] = (data.clips ?? []).filter((item) => item.lane === drums?.id);
    expect(kick).toMatchObject({
      fadeIn: 0.5,
      length: 1,
      name: "Kick",
      offset: 0.25,
      start: 4,
    });
    const [chords] = (data.clips ?? []).filter(
      (item) => item.lane === keys?.id
    );
    expect(chords).toMatchObject({
      color: "blue",
      length: 8,
      muted: true,
      start: 0,
    });
    // A MIDI clip still loops its whole source.
    expect(chords?.loop).toBeUndefined();
    const notes = data.sources?.find((source) => source.id === chords?.source);
    expect(notes?.kind === "midi" && notes.notes).toEqual([
      { id: "note-1", lane: "60", length: 2, start: 0, velocity: 0.75 },
      { id: "note-2", lane: "64", length: 2, start: 2, velocity: 0.5 },
    ]);
  });

  test("a sound keeps its tempo through the warp map, its beats the clip's", () => {
    const { read } = roundTrip();
    expect(read.sounds).toEqual([
      { id: "sound-1", name: "Kick", path: "audio/Kick.wav", tempo: 100 },
    ]);
  });

  test("MIX-009: the main track's devices go on the master channel, and come back on it", () => {
    const { project } = writeDawproject(
      {
        ...SONG,
        tracks: [
          ...SONG.tracks,
          { devices: [compressor], id: "main", kind: "main", name: "Main" },
        ],
      },
      -3,
      SOUNDS
    );
    const read = readDawproject(parse(project));
    const main = read.data.tracks.find((track) => track.kind === "main");
    expect(main?.devices?.map((device) => device.device)).toEqual([
      "audioui.compressor",
    ]);
    expect(read.data.tracks.at(-1)).toBe(main);
    expect(read.mainVolume).toBe(-3);
  });

  test("AUT-005: the automation of a track's devices is left out, and said once", () => {
    const point = { length: 0, start: 0, value: 4 };
    const { report } = writeDawproject(
      {
        ...SONG,
        points: [
          { ...point, id: "a", lane: "keys/device:device-2:ratio" },
          { ...point, id: "b", lane: "keys/device:device-2:thresholdDb" },
        ],
      },
      0,
      SOUNDS
    );
    expect(report.filter((line) => line.includes("automation"))).toEqual([
      "Keys: the automation of its devices left out",
    ]);
  });

  test("the automation of volumes, pans and sends comes back on its lanes", () => {
    const { data } = roundTrip().read;
    const drums = trackNamed(data, "Drums");
    const keys = trackNamed(data, "Keys");
    const reverb = trackNamed(data, "Reverb");
    const on = (lane: string) =>
      (data.points ?? [])
        .filter((point) => point.lane === lane)
        .map((point) => [point.start, point.value]);
    expect(on(`${drums?.id}/volume`)).toEqual([
      [0, -12],
      [8, 0],
    ]);
    expect(on(`${keys?.id}/pan`)).toEqual([[4, -25]]);
    expect(on(`${drums?.id}/${sendId(reverb?.id ?? "")}`)).toEqual([[2, -6]]);
    expect(drums?.automation).toEqual(["volume", sendId(reverb?.id ?? "")]);
  });

  test("the tempo and its changes, the time signatures and the markers come back in beats", () => {
    const { data } = roundTrip().read;
    expect(data.bpm).toBe(100);
    expect(data.tempi).toEqual([{ at: 32, bpm: 140, ramp: true }]);
    expect(data.signatures).toEqual([
      { at: 0, beatsPerBar: 4, beatUnit: 4 },
      { at: 64, beatsPerBar: 3, beatUnit: 4 },
    ]);
    expect(data.markers).toEqual([{ at: 16, name: "Verse" }]);
    expect(data.length).toBe(256);
  });

  test("times written in seconds are read through the tempo", () => {
    const xml = `<?xml version="1.0"?>
<Project version="1.0">
  <Transport><Tempo id="tempo" unit="bpm" value="120"/></Transport>
  <Structure>
    <Track contentType="notes" id="t1" name="Lead">
      <Channel id="c1" role="regular"><Volume id="v1" unit="linear" value="1"/></Channel>
    </Track>
  </Structure>
  <Arrangement id="a">
    <Lanes id="l" timeUnit="seconds">
      <Lanes id="l1" track="t1">
        <Clips id="cs">
          <Clip contentTimeUnit="seconds" duration="2" time="1">
            <Notes id="n" timeUnit="seconds"><Note duration="0.5" key="62" time="0.5" vel="0.8"/></Notes>
          </Clip>
        </Clips>
      </Lanes>
    </Lanes>
  </Arrangement>
</Project>`;
    const { data } = readDawproject(parse(xml));
    const [clip] = data.clips ?? [];
    expect(clip).toMatchObject({ length: 4, start: 2 });
    // Without a loop of its own, a clip of the format plays its notes once.
    expect(clip?.loop).toBeNull();
    const [source] = data.sources ?? [];
    expect(source?.kind === "midi" && source.notes[0]).toMatchObject({
      lane: "62",
      length: 1,
      start: 1,
    });
  });

  test("a file that is no DAWproject is refused", () => {
    expect(() => readDawproject(parse("<Song/>"))).toThrow(
      "This is not a DAWproject project."
    );
  });

  test("a whole archive goes out and comes back with its sounds", async () => {
    const { file, report } = await exportDawproject(SONG, -3);
    expect(report).toContain("The loop left out: the format has none");
    const back = await importDawproject(file, wavContext, parse);
    const sound = back.data.sources?.find((source) => source.kind === "audio");
    expect(sound?.kind === "audio" && sound.channels?.[0]?.length).toBe(48_000);
    expect(sound?.kind === "audio" && sound.tempo).toBe(100);
    expect(back.data.clips).toHaveLength(2);
    expect(back.mainVolume).toBe(-3);
  });
});
