import { describe, expect, test } from "bun:test";
import type { ArrangementData } from "@/lib/arrangement-session";
import { newProject } from "@/lib/daw/project";
import { openSources, readProject, writeProject } from "@/lib/daw/project-file";
import { type AudioSource, keptOf } from "@/lib/models/sources";

const CHANNELS = [
  new Float32Array([0.5, -0.5, 0.25]),
  new Float32Array([0.125, 0.25, 0.375]),
];

const KICK: AudioSource = {
  channels: CHANNELS,
  id: "kick",
  kind: "audio",
  name: "Kick",
  rate: 48_000,
  tempo: 120,
};

const DATA: ArrangementData = {
  ...newProject(),
  clips: [
    { id: "kick-1", lane: "track-3", length: 4, source: "kick", start: 0 },
  ],
  sources: [KICK],
};

const keptSamples = async (id: string, count: number) =>
  id === "kick" && count === 2
    ? CHANNELS.map((channel) => channel.slice())
    : null;

describe("PRJ-001 a project as a document", () => {
  test("its data comes back, each sound's samples read by its id", async () => {
    const document = readProject(writeProject(DATA, -6));
    const { missing, sources } = await openSources(
      document.data.sources,
      keptSamples
    );
    expect(missing).toEqual([]);
    const opened: ArrangementData = { ...document.data, sources };
    expect(opened).toEqual(DATA);
    expect(document.main.volume).toBe(-6);
  });

  test("a sound's samples stay out of the document", () => {
    const text = writeProject(DATA, 0);
    expect(text).not.toContain("0.375");
    expect(readProject(text).data.sources).toContainEqual(
      expect.objectContaining({ channels: 2, frames: 3, id: "kick" })
    );
  });

  test("a sound whose samples are gone plays silence for as long as it lasted", async () => {
    const document = readProject(writeProject(DATA, 0));
    const { missing, sources } = await openSources(
      document.data.sources,
      async () => null
    );
    expect(missing).toEqual(["Kick"]);
    const silent = sources.find((source) => source.id === "kick");
    expect(silent?.kind === "audio" ? silent.channels : []).toEqual([
      new Float32Array(3),
      new Float32Array(3),
    ]);
  });

  test("the first sounds an edited sound opens by name are written with their files, and none when there are none (CLP-025)", () => {
    const named = {
      channels: 2,
      frames: 3,
      name: "kick.wav",
      path: "kick~a1",
      rate: 48_000,
    };
    expect(readProject(writeProject(DATA, 0, [], [named])).names).toEqual([
      named,
    ]);
    expect(writeProject(DATA, 0, [], [])).not.toContain('"names"');
  });

  test("a sound kept in a file is written as it was and opens kept, its samples not read (CLP-025)", async () => {
    const kept = keptOf(CHANNELS);
    const text = writeProject(
      { ...DATA, sources: [{ ...KICK, channels: undefined, kept }] },
      0
    );
    expect(text).not.toContain("leaves");
    const document = readProject(text);
    expect(document.data.sources).toContainEqual(
      expect.objectContaining({ channels: 2, frames: 3, id: "kick" })
    );
    const read: string[] = [];
    const { sources } = await openSources(
      document.data.sources,
      (id) => {
        read.push(id);
        return Promise.resolve(null);
      },
      ({ channels, frames }) => Promise.resolve({ ...kept, channels, frames })
    );
    expect(read).toEqual([]);
    const opened = sources.find((source) => source.id === "kick");
    expect(opened?.kind === "audio" && opened.channels).toBeUndefined();
    expect(opened?.kind === "audio" && opened.kept?.leaves).toEqual(
      kept.leaves
    );
  });

  test("a file of another kind or version is refused, saying why", () => {
    expect(() => readProject("{")).toThrow("not JSON");
    expect(() => readProject('{"format":"other"}')).toThrow(
      "not an audio/ui project"
    );
    expect(() =>
      readProject('{"format":"audio-ui-daw","version":1,"doc":{}}')
    ).toThrow("another version (1)");
  });
});
