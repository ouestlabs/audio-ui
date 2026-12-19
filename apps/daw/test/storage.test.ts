import { describe, expect, test } from "bun:test";
import {
  createStoredSounds,
  keepsInFile,
  samplesPath,
} from "@/lib/daw/storage";
import { keptOf } from "@/lib/models/sources";

const sound = () => ({ channels: [new Float32Array(4)] });

describe("createStoredSounds", () => {
  test("each version of a sound's samples has a file of its own, named for the sound", () => {
    const stored = createStoredSounds();
    const first = stored.nameOf("kick");
    const second = stored.nameOf("kick");
    expect(first).toStartWith("kick~");
    expect(second).not.toBe(first);
    expect(samplesPath(first)).toEqual(["daw", "samples", first]);
  });

  test("a file is known for the samples written to it, as they are, until the document no longer names it", () => {
    const stored = createStoredSounds();
    const before = sound();
    stored.hold(before, "kick~1");
    stored.only(new Set(["kick~1"]));
    expect(stored.fileOf(before)).toBe("kick~1");
    // An edit makes new samples: none written yet.
    const after = sound();
    expect(stored.fileOf(after)).toBeUndefined();
    stored.hold(after, "kick~2");
    stored.only(new Set(["kick~2"]));
    // Back from an undo, the samples whose file went are written again.
    expect(stored.fileOf(before)).toBeUndefined();
    expect(stored.fileOf(after)).toBe("kick~2");
  });

  test("a file held while a save is under way outlives that save, then goes once no save names it", () => {
    const stored = createStoredSounds();
    const kept = { kept: keptOf([new Float32Array(4)]) };
    stored.hold(kept, "sound~1");
    // The save began before it was held, so it does not name it.
    stored.only(new Set());
    expect(stored.keeps("sound~1")).toBe(true);
    expect(stored.fileOf(kept)).toBe("sound~1");
    stored.only(new Set());
    expect(stored.keeps("sound~1")).toBe(false);
  });
});

describe("keepsInFile", () => {
  test("a sound of a minute or more, of one or two channels, stays in its file", () => {
    expect(keepsInFile(2, 60 * 48_000, 48_000)).toBe(true);
    expect(keepsInFile(2, 59 * 48_000, 48_000)).toBe(false);
    expect(keepsInFile(6, 600 * 48_000, 48_000)).toBe(false);
  });
});
