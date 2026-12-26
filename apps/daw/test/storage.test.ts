import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { recallFolder, rememberFolder } from "@/lib/daw/folder";
import { readSettings } from "@/lib/daw/settings";
import {
  clearProject,
  createStoredSounds,
  keepsInFile,
  loadSamples,
  samplesPath,
  saveSamples,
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

describe("saveSamples", () => {
  const { storage } = navigator;
  const kept = (value: unknown) =>
    Object.defineProperty(navigator, "storage", { configurable: true, value });
  afterEach(() => kept(storage));

  test("a long sound is written a piece at a time, and read back as it was", async () => {
    const pieces: Blob[] = [];
    const file = {
      createWritable: () =>
        Promise.resolve({
          close: () => Promise.resolve(),
          // As WebKit does: of a view, the whole buffer under it.
          write: (piece: Blob | Float32Array<ArrayBuffer>) => {
            pieces.push(
              new Blob([piece instanceof Blob ? piece : piece.buffer])
            );
            return Promise.resolve();
          },
        }),
      getFile: () => Promise.resolve(new Blob(pieces)),
    };
    const folder = {
      getDirectoryHandle: () => Promise.resolve(folder),
      getFileHandle: () => Promise.resolve(file),
    };
    kept({ getDirectory: () => Promise.resolve(folder) });
    const channels = [1, 2].map((sign) =>
      Float32Array.from({ length: 5_000_000 }, (_, index) => sign * index)
    );
    await saveSamples("long~1", channels);
    expect(pieces.length).toBe(4);
    expect(Math.max(...pieces.map((piece) => piece.size))).toBe(16_777_216);
    const back = await loadSamples("long~1", 2);
    expect(back?.length).toBe(2);
    expect(
      back?.every(
        (channel, index) =>
          Buffer.compare(
            new Uint8Array(channel.buffer),
            new Uint8Array(channels[index]?.buffer ?? new ArrayBuffer(0))
          ) === 0
      )
    ).toBe(true);
  });
});

describe("a browser that refuses to keep anything", () => {
  const refused = () => {
    throw new DOMException("Access is denied.", "SecurityError");
  };
  const names = ["indexedDB", "localStorage"] as const;
  const was = names.map(
    (name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const
  );
  const { storage } = navigator;
  beforeEach(() => {
    for (const name of names) {
      Object.defineProperty(globalThis, name, {
        configurable: true,
        get: refused,
      });
    }
    Object.defineProperty(navigator, "storage", {
      configurable: true,
      value: { getDirectory: async () => refused() },
    });
  });
  afterEach(() => {
    for (const [name, descriptor] of was) {
      if (descriptor) {
        Object.defineProperty(globalThis, name, descriptor);
      } else {
        Reflect.deleteProperty(globalThis, name);
      }
    }
    Object.defineProperty(navigator, "storage", {
      configurable: true,
      value: storage,
    });
  });

  test("opens with the settings as new, and no folder", async () => {
    expect(readSettings().latency).toBe("interactive");
    expect(await recallFolder()).toBeNull();
  });

  test("lets a new project start, with nothing to forget", async () => {
    await clearProject();
    await rememberFolder(null);
  });
});
