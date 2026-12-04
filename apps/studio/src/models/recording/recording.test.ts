import { describe, expect, it } from "bun:test";
import { createModelHistory } from "@/models/history";
import { createMeter } from "@/models/meter";
import {
  createRecording,
  type RecordInput,
  type RecordStream,
} from "@/models/recording";
import { createSelection } from "@/models/selection";
import { createSequence } from "@/models/sequence";
import { type AudioSource, createSources } from "@/models/sources";
import { createTakes } from "@/models/takes";
import { createTracks } from "@/models/tracks";
import { createTransport } from "@/models/transport";

const AGENT = { reason: "agent", source: "agent" };

/** A thousand samples a second: at 120 BPM, five hundred a beat. */
const RATE = 1000;
const BEAT = RATE / 2;

/** An input the test feeds: `push` sends so many samples, each its index. */
function fakeInput(refuse?: string) {
  let heard: ((channels: readonly Float32Array[]) => void) | undefined;
  let sent = 0;
  let stopped = 0;
  const input: RecordInput = {
    start: () =>
      refuse
        ? Promise.reject(new Error(refuse))
        : Promise.resolve<RecordStream>({
            listen: (block) => {
              heard = block;
            },
            rate: RATE,
            stop: () => {
              stopped += 1;
            },
          }),
  };
  const push = (count: number) => {
    const block = new Float32Array(count).map((_, index) => sent + index);
    sent += count;
    heard?.([block]);
  };
  return { input, push, stopped: () => stopped };
}

/** Eight bars: the drums an audio track, armed, the keys a MIDI one. */
function song(options: { armed?: string[]; refuse?: string } = {}) {
  const meter = createMeter({ length: 32 });
  const sequence = createSequence(
    {
      id: "song",
      kind: "clips",
      label: "Song",
      lanes: [
        { id: "drums", label: "Drums" },
        { id: "keys", label: "Keys" },
      ],
      length: 32,
      step: 0.25,
    },
    { items: [], places: meter }
  );
  const selection = createSelection({ places: meter, sequence });
  const history = createModelHistory();
  const armed = new Set(options.armed ?? ["drums"]);
  const tracks = createTracks({
    batch: history.batch,
    initial: [
      { armed: armed.has("drums"), id: "drums" },
      { armed: armed.has("keys"), id: "keys", kind: "midi" },
    ],
    selection,
    sequence,
  });
  const sources = createSources({ batch: history.batch, sequence });
  history.track(tracks);
  history.track(sequence);
  history.track(sources);
  const takes = createTakes({ places: meter, selection, sequence, tracks });
  const now = 0;
  const transport = createTransport({ clock: () => now, meter });
  const fed = fakeInput(options.refuse);
  const recording = createRecording({
    batch: history.batch,
    input: fed.input,
    sequence,
    sources,
    takes,
    tracks,
    transport,
  });
  /** A lane's clips: place, length and source. */
  const lane = (id: string) =>
    sequence
      .get()
      .filter((item) => item.lane === id)
      .map((item) => [item.start, item.length, item.source]);
  const takeLanes = () =>
    (tracks.get().find((track) => track.id === "drums")?.takes ?? []).map(
      (take) => take.id
    );
  return {
    fed,
    history,
    lane,
    recording,
    sequence,
    sources,
    takeLanes,
    tracks,
    transport,
  };
}

/** Lets the input start. */
const started = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("recording", () => {
  it("refuses with no audio track armed, saying why", () => {
    const { recording, transport } = song({ armed: ["keys"] });
    expect(recording.record()).toMatchObject({
      error: expect.stringContaining("No audio track is armed"),
      ok: false,
    });
    expect(transport.state().playing).toBe(false);
  });

  it("records from the position into each armed audio track: a take lane holds it, comped onto the track's lane, one step", async () => {
    const { fed, history, lane, recording, sources, takeLanes, transport } =
      song();
    transport.seek(4);
    expect(recording.record(AGENT)).toMatchObject({
      ok: true,
      tracks: ["Drums"],
    });
    expect(transport.state().playing).toBe(true);
    await started();
    fed.push(2 * BEAT);
    expect(recording.take()).toMatchObject({
      at: 4,
      length: 2 * BEAT,
      rate: BEAT,
      tracks: ["drums"],
    });
    expect(recording.stop(AGENT)).toMatchObject({ ok: true, passes: 1 });
    expect(transport.state().playing).toBe(true);
    expect(fed.stopped()).toBe(1);
    expect(recording.take()).toBeNull();
    const source = sources.get()[0] as AudioSource;
    expect(source).toMatchObject({ kind: "audio", rate: RATE, tempo: 120 });
    expect(source.channels[0]?.length).toBe(2 * BEAT);
    expect(takeLanes()).toHaveLength(1);
    expect(lane(takeLanes()[0] ?? "")).toEqual([[4, 2, source.id]]);
    expect(lane("drums")).toEqual([[4, 2, source.id]]);
    expect(lane("keys")).toEqual([]);
    history.undo();
    expect(sources.get()).toHaveLength(0);
    expect(takeLanes()).toHaveLength(0);
    expect(lane("drums")).toEqual([]);
  });

  it("makes a take of each turn of the loop, the track's lane playing the last, a step each", async () => {
    const { fed, history, lane, recording, takeLanes, transport } = song();
    transport.loop(0, 4);
    transport.seek(0);
    recording.record();
    await started();
    // A turn and a half: the first written at the loop's end.
    fed.push(6 * BEAT);
    expect(recording.get().passes).toBe(1);
    expect(recording.take()).toMatchObject({ at: 0, length: 2 * BEAT });
    recording.stop();
    expect(takeLanes()).toHaveLength(2);
    const [first, second] = takeLanes().map((id) => lane(id)[0]);
    expect(first?.slice(0, 2)).toEqual([0, 4]);
    expect(second?.slice(0, 2)).toEqual([0, 2]);
    // The last over the first where it plays, the first after it.
    expect(lane("drums").map(([start, length]) => [start, length])).toEqual([
      [0, 2],
      [2, 2],
    ]);
    history.undo();
    expect(takeLanes()).toHaveLength(1);
    expect(lane("drums")).toEqual([[0, 4, first?.[2]]]);
  });

  it("with punch in waits for the loop's start, and with punch out stops at its end, the transport playing on", async () => {
    const { fed, lane, recording, transport } = song();
    transport.loop(4, 8);
    transport.loop(false);
    transport.punch("in", true);
    transport.punch("out", true);
    transport.seek(2);
    recording.record();
    await started();
    fed.push(8 * BEAT);
    expect(recording.get()).toMatchObject({ passes: 1, recording: false });
    expect(transport.state().playing).toBe(true);
    expect(lane("drums").map(([start, length]) => [start, length])).toEqual([
      [4, 4],
    ]);
    expect(fed.stopped()).toBe(1);
  });

  it("stops with the transport, the take so far written", async () => {
    const { fed, lane, recording, transport } = song();
    recording.record();
    await started();
    fed.push(BEAT);
    transport.stop();
    expect(recording.get()).toMatchObject({ passes: 1, recording: false });
    expect(lane("drums")).toHaveLength(1);
  });

  it("stops when asked again, and writes nothing of a pass with no sound", async () => {
    const { lane, recording } = song();
    recording.record();
    await started();
    expect(recording.record()).toMatchObject({ ok: true, passes: 0 });
    expect(recording.get().recording).toBe(false);
    expect(lane("drums")).toEqual([]);
    expect(recording.stop().ok).toBe(false);
  });

  it("says why the input did not start", async () => {
    const { recording } = song({ refuse: "Permission denied" });
    recording.record();
    await started();
    expect(recording.get().recording).toBe(false);
    expect(recording.get().error).toContain("Permission denied");
    expect(recording.agent.read().error).toContain("Permission denied");
  });

  it("is an agent's: it records and stops, and reads what is armed and the take as it comes", async () => {
    const { fed, recording, transport } = song();
    transport.seek(4);
    expect(recording.agent.read()).toEqual({
      armed: ["Drums"],
      passes: 0,
      recording: false,
    });
    expect(recording.agent.call("record", [], AGENT).ok).toBe(true);
    await started();
    fed.push(BEAT);
    expect(recording.agent.read()).toMatchObject({
      recording: true,
      take: { at: "2.1.1", beats: 1 },
    });
    expect(recording.agent.call("stop", [], AGENT)).toMatchObject({
      ok: true,
      passes: 1,
    });
  });
});
