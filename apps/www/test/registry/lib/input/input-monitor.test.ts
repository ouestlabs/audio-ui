import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import type { ModelChange } from "@/models/model";
import { createParameter } from "@/models/parameter";
import type { Track } from "@/models/tracks";
import {
  bindInputMonitor,
  createMicInput,
} from "@/registry/lib/input/record-input";

/** What the page's microphone was asked, and the streams it gave. */
let streams: { device?: string; live: boolean; unplug: () => void }[] = [];
let refuses = false;
const original = navigator.mediaDevices;

beforeEach(() => {
  streams = [];
  refuses = false;
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia: ({ audio }: { audio: { deviceId?: string } }) => {
        if (refuses) {
          return Promise.reject(new Error("Not allowed"));
        }
        let ended = () => undefined as unknown;
        const stream = {
          device: audio.deviceId,
          live: true,
          unplug: () => ended(),
        };
        streams.push(stream);
        const track = {
          addEventListener: (_: string, heard: () => void) => {
            ended = heard;
          },
          getSettings: () => ({ latency: 0.01 }),
          stop: () => {
            stream.live = false;
          },
        };
        return Promise.resolve({
          getAudioTracks: () => [track],
          getTracks: () => [track],
        });
      },
    },
  });
});

afterEach(() => {
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: original,
  });
});

const context = {
  createMediaStreamSource: () => ({ disconnect: () => undefined }),
  resume: () => Promise.resolve(),
} as unknown as AudioContext;

/** The promises under way, come to their end. */
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Tracks, armed as a test says. */
function tracksOf(list: readonly Partial<Track>[]) {
  let now = list as readonly Track[];
  const listeners = new Set<(change: ModelChange) => void>();
  return {
    arm: (...ids: string[]) => {
      const previous = now;
      now = now.map((track) => ({ ...track, armed: ids.includes(track.id) }));
      for (const listener of listeners) {
        listener({
          previous,
          reason: "arm",
          source: "programmatic",
          type: "commit",
          value: now,
        });
      }
    },
    get: () => now,
    subscribe: (listener: (change: ModelChange) => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** A monitor over three tracks, and what it last played where. */
function monitor(device?: () => string | undefined) {
  const tracks = tracksOf([
    { id: "voice" },
    { id: "guitar", kind: "audio" },
    { id: "keys", kind: "midi" },
  ]);
  const on = createParameter({
    default: false,
    id: "monitor-input",
    kind: "toggle",
    label: "Monitor input",
  });
  const mic = createMicInput(() => context, device);
  const played: (readonly string[])[] = [];
  const refused: unknown[] = [];
  const bound = bindInputMonitor({
    input: mic,
    monitorInput: (node, into) => played.push(node ? into : []),
    on,
    refused: (error) => refused.push(error),
    tracks,
  });
  return { bound, mic, on, played, refused, tracks };
}

describe("the microphone shared", () => {
  it("opens once for whoever asks at once, and closes with the last", async () => {
    const mic = createMicInput(() => context);
    const [take, live] = await Promise.all([mic.open(), mic.open()]);
    expect(streams).toHaveLength(1);
    expect(take.node).toBe(live.node);
    take.release();
    take.release();
    expect(streams[0]?.live).toBe(true);
    live.release();
    expect(streams[0]?.live).toBe(false);
    await mic.open();
    expect(streams).toHaveLength(2);
  });

  it("opens another when another is picked, or when the one held is unplugged", async () => {
    let device = "one";
    const mic = createMicInput(
      () => context,
      () => device
    );
    await mic.open();
    device = "two";
    await mic.open();
    expect(streams.map((stream) => stream.device)).toEqual(["one", "two"]);
    streams[1]?.unplug();
    await mic.open();
    expect(streams).toHaveLength(3);
  });
});

describe("REC-003 monitoring the input", () => {
  it("plays it on the armed audio tracks while it is on, and opens nothing else", async () => {
    const { on, played, tracks } = monitor();
    tracks.arm("voice", "keys");
    await settled();
    expect(streams).toHaveLength(0);
    on.set(true);
    await settled();
    expect(played).toEqual([["voice"]]);
    tracks.arm("voice", "guitar");
    expect(played.at(-1)).toEqual(["voice", "guitar"]);
    expect(streams).toHaveLength(1);
    tracks.arm("keys");
    expect(played.at(-1)).toEqual([]);
    expect(streams[0]?.live).toBe(false);
  });

  it("closes an input that comes after it was switched off", async () => {
    const { on, played, tracks } = monitor();
    tracks.arm("voice");
    on.set(true);
    on.set(false);
    await settled();
    expect(played).toEqual([]);
    expect(streams.map((stream) => stream.live)).toEqual([false]);
  });

  it("leaves a take its input when it is switched off", async () => {
    const { mic, on, tracks } = monitor();
    tracks.arm("voice");
    on.set(true);
    await settled();
    const take = await mic.open();
    on.set(false);
    expect(streams.map((stream) => stream.live)).toEqual([true]);
    take.release();
    expect(streams[0]?.live).toBe(false);
  });

  it("takes the input picked since, and tells why one could not open, asking once", async () => {
    let device = "one";
    const { bound, on, played, refused, tracks } = monitor(() => device);
    tracks.arm("voice");
    on.set(true);
    await settled();
    device = "two";
    bound.reopen();
    await settled();
    expect(
      streams.map((stream) => [stream.device, stream.live] as const)
    ).toEqual([
      ["one", false],
      ["two", true],
    ]);
    expect(played.at(-1)).toEqual(["voice"]);
    refuses = true;
    bound.reopen();
    await settled();
    tracks.arm("voice");
    await settled();
    expect(refused).toHaveLength(1);
    bound.stop();
  });
});
