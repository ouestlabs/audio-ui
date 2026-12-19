import { describe, expect, test } from "bun:test";
import { createStoredSounds, samplesPath } from "@/lib/daw/storage";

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
});
