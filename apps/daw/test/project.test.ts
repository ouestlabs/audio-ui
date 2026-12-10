import { describe, expect, test } from "bun:test";
import { newProject } from "@/lib/daw/project";

describe("ARR-009 tracks in a new project", () => {
  const project = newProject();
  const kinds = (kind: string) =>
    project.tracks.filter((track) => (track.kind ?? "audio") === kind);

  test("two MIDI tracks with a synth come first, then two audio tracks", () => {
    expect(
      project.tracks
        .filter((track) => track.kind !== "return")
        .map((track) => [track.name, track.kind])
    ).toEqual([
      ["1 MIDI", "midi"],
      ["2 MIDI", "midi"],
      ["3 Audio", "audio"],
      ["4 Audio", "audio"],
    ]);
    for (const track of kinds("midi")) {
      expect(track.devices?.some((device) => device.instrument)).toBe(true);
    }
  });

  test("a reverb return and a delay return follow, at 120 BPM", () => {
    expect(kinds("return").map((track) => track.name)).toEqual([
      "A Reverb",
      "B Delay",
    ]);
    expect(project.bpm).toBe(120);
  });

  test("every track has its own id", () => {
    const ids = project.tracks.map((track) => track.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
