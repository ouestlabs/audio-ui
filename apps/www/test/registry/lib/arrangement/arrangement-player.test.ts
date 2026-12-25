import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { ClipPlayerMessage, PlaybackState } from "@/engine/playback";
import { createArrangementPlayer } from "@/registry/lib/arrangement/arrangement-player";
import { createArrangementSession } from "@/registry/lib/arrangement/arrangement-session";

const RATE = 48_000;

const param = () => ({
  setTargetAtTime: () => undefined,
  setValueAtTime: () => undefined,
  value: 0,
});

/** A node of the audio graph that makes no sound. */
class SilentNode {
  readonly delayTime = param();
  readonly gain = param();
  connect<T>(to: T): T {
    return to;
  }
  disconnect() {
    return this;
  }
}

/** What the clip players were told to play, in order. */
let told: PlaybackState[] = [];

/** A clip player's node, which keeps what it is told. */
class ToldNode extends SilentNode {
  readonly port = {
    close: () => undefined,
    onmessage: undefined as
      | ((event: { data: { id: number } }) => void)
      | undefined,
    postMessage: (message: ClipPlayerMessage) => {
      if (message.type === "state") {
        told.push(message.state);
      }
      if (message.type === "sync") {
        this.port.onmessage?.({ data: { id: message.id } });
      }
    },
  };
}

const silentContext = () => {
  const node = () => new SilentNode();
  return {
    audioWorklet: { addModule: () => Promise.resolve() },
    createBuffer: (_channels: number, length: number) => ({
      getChannelData: () => new Float32Array(length),
    }),
    createChannelMerger: node,
    createChannelSplitter: node,
    createConvolver: node,
    createDelay: node,
    createGain: node,
    currentTime: 0,
    destination: node(),
    sampleRate: RATE,
  } as unknown as BaseAudioContext;
};

/** A track of sound at 120 bpm, two beats a second, its player's audio made and ready. */
async function readyPlayer() {
  const session = createArrangementSession({
    context: () => null,
    data: { bpm: 120, length: 64, tracks: [{ id: "drums", name: "Drums" }] },
    input: { start: () => Promise.reject(new Error("No input here.")) },
    notes: { start: () => Promise.reject(new Error("No notes here.")) },
  });
  const context = silentContext();
  const player = createArrangementPlayer({
    ...session,
    context: () => context,
    devices: () => undefined,
  });
  session.transport.play();
  await player.ready();
  // What a play waits for is heard of once its promises are through.
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
  return { player, transport: session.transport };
}

const { AudioWorkletNode: before } = globalThis;

beforeEach(() => {
  told = [];
  globalThis.AudioWorkletNode = ToldNode as unknown as typeof AudioWorkletNode;
});

afterEach(() => {
  globalThis.AudioWorkletNode = before;
});

describe("createArrangementPlayer, as the transport goes", () => {
  test("TRN-004: a seek while it plays has the clips play from there", async () => {
    const { player, transport } = await readyPlayer();
    expect(told.at(-1)).toMatchObject({ playing: true });
    transport.seek(18);
    expect(told.at(-1)).toMatchObject({ playing: true, position: 9 * RATE });
    player.dispose();
  });

  test("a seek while stopped has them stand there", async () => {
    const { player, transport } = await readyPlayer();
    transport.stop();
    transport.seek(18);
    expect(told.at(-1)).toMatchObject({ playing: false, position: 9 * RATE });
    player.dispose();
  });

  test("a change of the transport is told to them once", async () => {
    const { player, transport } = await readyPlayer();
    const { length } = told;
    transport.stop();
    expect(told.length).toBe(length + 1);
    transport.seek(18);
    expect(told.length).toBe(length + 2);
    transport.play();
    expect(told.length).toBe(length + 3);
    transport.metronome(true);
    expect(told.length).toBe(length + 3);
    player.dispose();
  });
});
