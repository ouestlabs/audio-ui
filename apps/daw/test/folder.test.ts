import { describe, expect, test } from "bun:test";
import type { ArrangementData } from "@/lib/arrangement-session";
import { openFolder, saveToFolder } from "@/lib/daw/folder";
import { newProject } from "@/lib/daw/project";
import { encodeAudio } from "@/lib/engine/files";
import type { AudioSource } from "@/lib/models/sources";

/** A folder of the disk, held in memory, as the browser's handle answers. */
class MemoryFolder {
  readonly files = new Map<string, ArrayBuffer | string>();
  readonly folders = new Map<string, MemoryFolder>();
  readonly name: string;

  constructor(name: string) {
    this.name = name;
  }

  getFileHandle(name: string, options: { create?: boolean } = {}) {
    if (!(this.files.has(name) || options.create)) {
      return Promise.reject(new DOMException(name, "NotFoundError"));
    }
    return Promise.resolve({
      createWritable: () =>
        Promise.resolve({
          close: () => Promise.resolve(),
          write: (data: ArrayBuffer | string) => {
            this.files.set(name, data);
            return Promise.resolve();
          },
        }),
      getFile: () =>
        Promise.resolve(new File([this.files.get(name) ?? ""], name)),
    });
  }

  getDirectoryHandle(name: string, options: { create?: boolean } = {}) {
    let folder = this.folders.get(name);
    if (!folder) {
      if (!options.create) {
        return Promise.reject(new DOMException(name, "NotFoundError"));
      }
      folder = new MemoryFolder(name);
      this.folders.set(name, folder);
    }
    return Promise.resolve(folder);
  }

  async *keys() {
    yield* [...this.files.keys(), ...this.folders.keys()];
  }

  get handle() {
    return this as unknown as FileSystemDirectoryHandle;
  }
}

/** A context that decodes the WAV files of 32-bit floats the encoder writes, as a browser's would. */
const context = {
  decodeAudioData: (bytes: ArrayBuffer) => {
    const view = new DataView(bytes);
    let at = 12;
    let channels = 1;
    while (at < bytes.byteLength) {
      const id = String.fromCharCode(
        ...new Uint8Array(bytes.slice(at, at + 4))
      );
      const size = view.getUint32(at + 4, true);
      if (id === "fmt ") {
        channels = view.getUint16(at + 10, true);
      }
      if (id === "data") {
        const all = new Float32Array(bytes.slice(at + 8, at + 8 + size));
        const frames = all.length / channels;
        const data = Array.from({ length: channels }, (_, channel) =>
          Float32Array.from(
            { length: frames },
            (_empty, frame) => all[frame * channels + channel] ?? 0
          )
        );
        return Promise.resolve({
          getChannelData: (channel: number) => data[channel],
          numberOfChannels: channels,
        });
      }
      at += 8 + size;
    }
    return Promise.reject(new Error("No data in this file."));
  },
  sampleRate: 48_000,
} as unknown as BaseAudioContext;

const KICK: AudioSource = {
  channels: [
    new Float32Array([0.5, -0.5, 0.25, 0]),
    new Float32Array([0.125, 0.25, 0.375, 0]),
  ],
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

describe("PRJ-006 and PRJ-007 a project folder of the disk", () => {
  test("a project saved to a folder opens again from it, its sounds read from their files", async () => {
    const folder = new MemoryFolder("Song");
    await saveToFolder(folder.handle, DATA, -3);
    expect([...folder.files.keys()]).toEqual(["Song.audioui"]);
    expect([...(folder.folders.get("Samples")?.files.keys() ?? [])]).toEqual([
      "Kick.wav",
    ]);
    const opened = await openFolder(folder.handle, context);
    expect(opened.missing).toEqual([]);
    expect(opened.mainVolume).toBe(-3);
    expect(opened.data).toEqual(DATA);
  });

  test("saving again writes no copy of a sound whose file holds the same bytes", async () => {
    const folder = new MemoryFolder("Song");
    await saveToFolder(folder.handle, DATA, 0);
    await saveToFolder(folder.handle, DATA, 0);
    expect([...(folder.folders.get("Samples")?.files.keys() ?? [])]).toEqual([
      "Kick.wav",
    ]);
  });

  test("a folder of the previous version opens through its conversion", async () => {
    const folder = new MemoryFolder("Older");
    const samples = await folder.getDirectoryHandle("Samples", {
      create: true,
    });
    samples.files.set(
      "Take.wav",
      await (
        await encodeAudio([new Float32Array(48_000)], {
          bitDepth: 32,
          format: "wav",
          sampleRate: 48_000,
        })
      ).arrayBuffer()
    );
    folder.files.set(
      "Older.audioui",
      JSON.stringify({
        doc: {
          clips: [
            {
              id: "take",
              name: "Take",
              recording: "rec-1",
              sourceLength: 1,
              track: "vocal",
              value: { fadeIn: 0, fadeOut: 0, length: 1, offset: 0, start: 0 },
            },
          ],
          duration: 8,
          tempo: { beatUnit: 4, beatsPerBar: 4, bpm: 120 },
          tracks: [{ color: 0, id: "vocal", kind: "audio", name: "Vocal" }],
        },
        format: "audio-ui-daw",
        samples: [{ id: "rec-1", name: "Take", path: "Samples/Take.wav" }],
        version: 1,
      })
    );
    const opened = await openFolder(folder.handle, context);
    expect(opened.missing).toEqual([]);
    expect(opened.data.clips).toEqual([
      {
        id: "take",
        lane: "vocal",
        length: 2,
        name: "Take",
        source: "rec-1",
        start: 0,
      },
    ]);
    const take = opened.data.sources?.[0];
    expect(take?.kind === "audio" ? take.channels[0]?.length : 0).toBe(48_000);
  });
});
