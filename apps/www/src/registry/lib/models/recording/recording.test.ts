import { afterEach, describe, expect, it, jest } from "bun:test";
import { createModelHistory } from "../history";
import { createMeter, lengthenTo } from "../meter";
import { createSelection } from "../selection";
import { createSequence, type Item } from "../sequence";
import { type AudioSource, createSources, type MidiSource } from "../sources";
import { createTakes } from "../takes";
import { createTracks } from "../tracks";
import { createTransport } from "../transport";
import {
  createNoteRecording,
  createRecording,
  gapsOf,
  type NoteEvent,
  type NoteInput,
  phaseOf,
  type RecordInput,
  type RecordStream,
  waitsToBegin,
} from ".";

const AGENT = { reason: "agent", source: "agent" };

/** A thousand samples a second: at 120 BPM, five hundred a beat. */
const RATE = 1000;
const BEAT = RATE / 2;

/** An input the test feeds: `push` sends so many samples, each its index; it tells its `latency`, in seconds, when given. */
function fakeInput(refuse?: string, latency?: number) {
  let heard: ((channels: readonly Float32Array[]) => void) | undefined;
  let sent = 0;
  let stopped = 0;
  const input: RecordInput = {
    start: () =>
      refuse
        ? Promise.reject(new Error(refuse))
        : Promise.resolve<RecordStream>({
            latency,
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

/** A MIDI input the test plays: `press` and `release` a key. */
function fakeNotes() {
  let heard: ((event: NoteEvent) => void) | undefined;
  let stopped = 0;
  const input: NoteInput = {
    start: () =>
      Promise.resolve({
        listen: (note) => {
          heard = note;
        },
        stop: () => {
          stopped += 1;
        },
      }),
  };
  return {
    input,
    press: (pitch: number, velocity = 0.8) =>
      heard?.({ on: true, pitch, velocity }),
    release: (pitch: number) => heard?.({ on: false, pitch, velocity: 0 }),
    stopped: () => stopped,
  };
}

/** A beat to the thousandth, as a clock's steps leave it. */
const roundedBeat = (beat: number | undefined) =>
  Math.round((beat ?? 0) * 1000) / 1000;

/** Eight bars: the drums an audio track, armed, the keys a MIDI one; with `notes` false, no MIDI input. */
function song(
  options: {
    armed?: string[];
    items?: Item[];
    /** The input's latency, in seconds. */
    latency?: number;
    notes?: boolean;
    refuse?: string;
    /** Whether a stop goes back to the start marker, as an arrangement's does. */
    returns?: boolean;
    /** Whether the transport waits for a tempo dragged to be let go, as an arrangement's does. */
    tempoOnCommit?: boolean;
  } = {}
) {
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
    { items: options.items ?? [], places: meter }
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
  history.track(meter);
  const takes = createTakes({ places: meter, selection, sequence, tracks });
  let now = 0;
  let creeping = 0;
  const transport = createTransport({
    clock: () => {
      now += creeping;
      return now;
    },
    meter,
    returns: options.returns,
    tempoOnCommit: options.tempoOnCommit,
  });
  const fed = fakeInput(options.refuse, options.latency);
  const played = fakeNotes();
  const recording = createRecording({
    batch: history.batch,
    input: fed.input,
    lengthen: (end, origin) => lengthenTo(meter, end, origin),
    meter,
    notes: options.notes === false ? undefined : played.input,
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
  const takeLanes = (track = "drums") =>
    (tracks.get().find(({ id }) => id === track)?.takes ?? []).map(
      (take) => take.id
    );
  /** The notes of a lane's first clip: pitch, start, length, velocity. */
  const notesOf = (id: string) => {
    const source = sources.source(lane(id)[0]?.[2] as string) as
      | MidiSource
      | undefined;
    return source?.notes.map((note) => [
      Number(note.lane),
      note.start,
      note.length,
      note.velocity,
    ]);
  };
  /** Moves the transport's clock on by so many seconds. */
  const later = (seconds: number) => {
    now += seconds;
  };
  return {
    /** Makes the clock move on by a microsecond each time it is read, as a page's does. */
    creep: () => {
      creeping = 1e-6;
    },
    fed,
    history,
    lane,
    later,
    meter,
    notesOf,
    played,
    recording,
    /** Plays so many seconds, the input's sound coming as they go, an eighth of a second at a time. */
    run: (seconds: number) => {
      for (let left = seconds; left > 0; left -= 0.125) {
        later(0.125);
        fed.push(RATE / 8);
      }
    },
    sequence,
    /** What the takes of a track hold, in the order they were recorded: where each starts, its beats, and for a sound the first and the last sample of the input in it. */
    takesOf: (track = "drums") =>
      takeLanes(track).map((id) => {
        const [start, length, source] = lane(id)[0] ?? [];
        const sound = sources.source(source as string);
        const samples =
          sound?.kind === "audio" ? (sound.channels?.[0] ?? []) : [];
        return [
          roundedBeat(start as number),
          roundedBeat(length as number),
          ...(sound?.kind === "audio" ? [samples[0], samples.at(-1)] : []),
        ];
      }),
    sources,
    takeLanes,
    tracks,
    transport,
  };
}

/** Lets the input start. */
const started = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Lets the input start under fake timers: its promises only. */
const settled = () =>
  Array.from({ length: 5 }).reduce<Promise<void>>(
    (turn) => turn.then(() => undefined),
    Promise.resolve()
  );

describe("recording after a count-in", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("waits for it: the inputs heard by no one until the transport plays, the take from where it was asked", async () => {
    jest.useFakeTimers();
    const { fed, later, lane, notesOf, played, recording, transport } = song({
      armed: ["drums", "keys"],
    });
    transport.seek(4);
    transport.countIn(true);
    expect(recording.record(AGENT)).toMatchObject({ ok: true });
    expect(transport.state()).toMatchObject({ counting: true, playing: false });
    await settled();
    // During the count-in: nothing is taken.
    fed.push(BEAT);
    played.press(60);
    played.release(60);
    expect(recording.take()).toBeNull();
    expect(recording.get().recording).toBe(true);
    // Its bar, two seconds at 120 BPM: then the transport plays from the position.
    later(2);
    jest.advanceTimersByTime(2000);
    expect(transport.state()).toMatchObject({ counting: false, playing: true });
    fed.push(2 * BEAT);
    played.press(64);
    later(0.5);
    played.release(64);
    expect(recording.take()).toMatchObject({ at: 4, length: 2 * BEAT });
    later(0.5);
    recording.stop(AGENT);
    expect(lane("drums")).toEqual([[4, 2, expect.any(String)]]);
    expect(notesOf("keys")).toEqual([[64, 0, 1, 0.8]]);
    transport.stop();
    jest.useRealTimers();
  });

  it("stops during the count-in, the transport playing nothing, and stops when the transport does", async () => {
    jest.useFakeTimers();
    const { fed, later, recording, transport } = song();
    transport.countIn(true);
    recording.record();
    await settled();
    recording.stop();
    expect(transport.state()).toMatchObject({
      counting: false,
      playing: false,
    });
    expect(fed.stopped()).toBe(1);
    later(3);
    jest.advanceTimersByTime(3000);
    expect(transport.state().playing).toBe(false);
    recording.record();
    await settled();
    transport.stop();
    expect(recording.get().recording).toBe(false);
    expect(fed.stopped()).toBe(2);
    jest.useRealTimers();
  });
});

describe("recording, its phase", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  /** The phases a recording went through, each once, as its listeners heard them. */
  const phasesOf = (recording: ReturnType<typeof song>["recording"]) => {
    const heard: string[] = [];
    recording.subscribe(() => {
      const { phase } = recording.get();
      if (heard.at(-1) !== phase) {
        heard.push(phase);
      }
    });
    return heard;
  };

  it("is read from what it holds: idle unasked, then the count-in, its inputs starting, waiting for its take or recording", () => {
    const at = (
      counting: boolean,
      inputs: ("taking" | "waiting")[],
      recording = true
    ) => phaseOf({ counting, inputs, recording });
    expect(at(true, ["taking"], false)).toBe("idle");
    expect(at(true, ["taking"])).toBe("counting");
    expect(at(false, [])).toBe("starting");
    expect(at(false, ["waiting", "waiting"])).toBe("waiting");
    expect(at(false, ["waiting", "taking"])).toBe("recording");
    expect(
      (["idle", "starting", "counting", "waiting", "recording"] as const).map(
        waitsToBegin
      )
    ).toEqual([false, true, true, true, false]);
  });

  it("starts with its input, then records: an agent reads it while it goes on", async () => {
    const { recording, transport } = song();
    const heard = phasesOf(recording);
    recording.record(AGENT);
    expect(recording.agent.read()).toMatchObject({
      phase: "starting",
      recording: true,
    });
    await started();
    expect(recording.agent.read()).toMatchObject({ phase: "recording" });
    recording.stop(AGENT);
    expect(recording.agent.read()).not.toHaveProperty("phase");
    expect(heard).toEqual(["starting", "recording", "idle"]);
    transport.stop();
  });

  it("counts in, then records from the count's end, never starting again in between", async () => {
    jest.useFakeTimers();
    const { later, recording, transport } = song({ armed: ["drums", "keys"] });
    const heard = phasesOf(recording);
    transport.countIn(true);
    recording.record(AGENT);
    await settled();
    expect(recording.get().phase).toBe("counting");
    later(2);
    jest.advanceTimersByTime(2000);
    expect(recording.get().phase).toBe("recording");
    expect(heard).toEqual(["starting", "counting", "recording"]);
    recording.stop(AGENT);
    transport.stop();
  });

  it("with punch in, waits for the loop's start, then records", async () => {
    const { fed, recording, transport } = song();
    transport.loop(4, 8);
    transport.loop(false);
    transport.punch("in", true);
    transport.seek(2);
    recording.record();
    await started();
    expect(recording.get().phase).toBe("waiting");
    // Two beats of samples, up to the loop's start: its take begins.
    fed.push(2 * BEAT + 1);
    expect(recording.get().phase).toBe("recording");
    recording.stop();
    transport.stop();
  });
});

describe("recording, what it does to the transport", () => {
  it("stopped, leaves the transport playing on to the arrangement's end, no longer endless", async () => {
    const { recording, transport } = song();
    recording.record();
    expect(transport.agent.read()).toMatchObject({
      endless: true,
      playing: true,
    });
    await started();
    recording.stop();
    expect(transport.state().playing).toBe(true);
    expect(transport.agent.read()).not.toHaveProperty("endless");
    transport.stop();
  });

  it("its input refusing, stops the transport it started", async () => {
    const { recording, transport } = song({ refuse: "Permission denied" });
    recording.record();
    expect(transport.state().playing).toBe(true);
    await started();
    expect(recording.get()).toMatchObject({
      phase: "idle",
      recording: false,
    });
    expect(transport.state().playing).toBe(false);
  });

  it("its input refusing, leaves a transport that played before playing on, no longer endless", async () => {
    const { recording, transport } = song({ refuse: "Permission denied" });
    transport.play();
    recording.record();
    await started();
    expect(transport.state().playing).toBe(true);
    expect(transport.agent.read()).not.toHaveProperty("endless");
    transport.stop();
  });
});

describe("recording", () => {
  it("refuses with no track armed, saying why, and a MIDI track with no note input", () => {
    const { recording, transport } = song({ armed: [] });
    expect(recording.record()).toMatchObject({
      error: expect.stringContaining("No track is armed"),
      ok: false,
    });
    expect(transport.state().playing).toBe(false);
    const deaf = song({ armed: ["keys"], notes: false }).recording;
    expect(deaf.record()).toMatchObject({
      error: expect.stringContaining("No audio track is armed"),
      ok: false,
    });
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
    expect(source.channels?.[0]?.length).toBe(2 * BEAT);
    expect(takeLanes()).toHaveLength(1);
    expect(lane(takeLanes()[0] ?? "")).toEqual([[4, 2, source.id]]);
    expect(lane("drums")).toEqual([[4, 2, source.id]]);
    expect(lane("keys")).toEqual([]);
    history.undo();
    expect(sources.get()).toHaveLength(0);
    expect(takeLanes()).toHaveLength(0);
    expect(lane("drums")).toEqual([]);
  });

  it("counts a take recorded through a tempo change in the song's beats: the change goes with it", async () => {
    const { fed, lane, meter, recording, sources, takeLanes, transport } =
      song();
    meter.tempo("1.3", 60);
    transport.seek(0);
    recording.record(AGENT);
    await started();
    // Two seconds: two beats at 120, then one at 60.
    fed.push(4 * BEAT);
    recording.stop(AGENT);
    expect(sources.get()[0]).toMatchObject({
      tempi: [
        { at: 0, bpm: 120 },
        { at: 2, bpm: 60 },
      ],
      tempo: 120,
    });
    expect(
      lane(takeLanes()[0] as string).map(([start, length]) => [start, length])
    ).toEqual([[0, 3]]);
  });

  it("makes the arrangement last until a take that goes past its end ends, to the bar after, one step with it", async () => {
    const { fed, history, lane, meter, recording, takeLanes, transport } =
      song();
    transport.seek(30);
    recording.record(AGENT);
    await started();
    fed.push(4 * BEAT);
    recording.stop(AGENT);
    expect(meter.length()).toBe(36);
    const [take] = takeLanes();
    expect(
      lane(take as string).map(([start, length]) => [start, length])
    ).toEqual([[30, 4]]);
    expect(lane("drums").map(([start, length]) => [start, length])).toEqual([
      [30, 4],
    ]);
    history.undo();
    expect(meter.length()).toBe(32);
    expect(takeLanes()).toHaveLength(0);
  });

  it("starts the take where it was asked, the moment the input took to start silent, so no sliver of what was there is left before it", async () => {
    const beat: Item = {
      id: "beat",
      lane: "drums",
      length: 8,
      name: "Beat",
      source: "loop",
      start: 4,
    };
    const { fed, later, lane, recording, sources, transport } = song({
      items: [beat],
    });
    transport.seek(4);
    recording.record();
    // The input starts 20 ms after: a twenty-fifth of a beat, less than a step.
    later(0.02);
    await started();
    fed.push(2 * BEAT);
    expect(recording.take()).toMatchObject({ at: 4, length: 2 * BEAT + 20 });
    recording.stop();
    const take = sources.get()[0] as AudioSource;
    expect(take.channels?.[0]?.slice(18, 22)).toEqual(
      Float32Array.from([0, 0, 0, 1])
    );
    expect(lane("drums")).toEqual([
      [4, 2.04, take.id],
      [6.04, 5.96, "loop"],
    ]);
  });

  it("starts the take where it was asked however long the input took, and where the transport is when it was already playing", async () => {
    const { fed, later, lane, recording, transport } = song({
      items: [
        {
          id: "beat",
          lane: "drums",
          length: 8,
          name: "Beat",
          source: "loop",
          start: 4,
        },
      ],
    });
    transport.seek(2);
    transport.play();
    // Playing from beat 2, a second later it is at beat 4.
    later(1);
    recording.record();
    // Half a second, a beat, before the input starts: silent in the take.
    later(0.5);
    await started();
    fed.push(2 * BEAT);
    recording.stop();
    expect(lane("drums").map(([start, length]) => [start, length])).toEqual([
      [4, 3],
      [7, 5],
    ]);
  });

  it("places a take as early as its input's latency says, its start where it was asked", async () => {
    // 50 ms: fifty samples, a tenth of a beat.
    const { fed, lane, recording, sources, transport } = song({
      latency: 0.05,
    });
    transport.seek(4);
    recording.record();
    await started();
    fed.push(2 * BEAT);
    recording.stop();
    const take = sources.get()[0] as AudioSource;
    // The first fifty came before the take: the sound of beat 4 is the fiftieth.
    expect(take.channels?.[0]?.slice(0, 2)).toEqual(
      Float32Array.from([50, 51])
    );
    const [start, length, source] = lane("drums")[0] ?? [];
    expect([start, source]).toEqual([4, take.id]);
    expect(length).toBeCloseTo(1.9);
    expect(recording.get().inputLatency).toBe(0.05);
  });

  it("moves its takes by the offset, earlier above 0 and later below, from the next recording on", async () => {
    const { fed, lane, recording, sources, transport } = song({
      latency: 0.05,
    });
    expect(recording.setOffset(20, AGENT)).toEqual({
      offset: "20 ms",
      ok: true,
    });
    transport.seek(4);
    recording.record();
    await started();
    fed.push(2 * BEAT);
    recording.stop();
    const earlier = sources.get()[0] as AudioSource;
    expect(earlier.channels?.[0]?.[0]).toBe(70);
    // Later than the input says: the take starts silent where it was asked.
    recording.setOffset(-100);
    transport.stop();
    transport.seek(8);
    recording.record();
    await started();
    fed.push(BEAT);
    recording.stop();
    const later = sources.get()[1] as AudioSource;
    expect(later.channels?.[0]?.slice(49, 51)).toEqual(
      Float32Array.from([0, 1000])
    );
    expect(lane("drums").at(-1)?.[0]).toBe(8);
    expect(lane("drums").at(-1)?.[1]).toBeCloseTo(1.1);
    expect(recording.setOffset(600)).toMatchObject({ ok: false });
    expect(recording.get().offset).toBe(-100);
  });

  it("with punch in and the input's latency, the take still starts at the loop's start", async () => {
    const { fed, lane, recording, sources, transport } = song({
      latency: 0.05,
    });
    transport.loop(4, 8);
    transport.loop(false);
    transport.punch("in", true);
    transport.seek(2);
    recording.record();
    await started();
    fed.push(3 * BEAT);
    recording.stop();
    const take = sources.get()[0] as AudioSource;
    // Two beats to the loop's start and fifty samples of latency passed over.
    expect(take.channels?.[0]?.[0]).toBe(2 * BEAT + 50);
    expect(lane("drums")[0]?.[0]).toBe(4);
    expect(lane("drums")[0]?.[1]).toBeCloseTo(0.9);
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
      offset: "0 ms",
      overdub: false,
      passes: 0,
      quantize: 0,
      recording: false,
    });
    expect(recording.agent.call("offset", [12.5], AGENT)).toEqual({
      offset: "12.5 ms",
      ok: true,
    });
    expect(recording.agent.call("record", [], AGENT).ok).toBe(true);
    await started();
    fed.push(BEAT);
    expect(recording.agent.read()).toMatchObject({
      inputLatency: "0 ms",
      offset: "12.5 ms",
      recording: true,
      // Thirteen samples of a beat's five hundred came before it.
      take: { at: "2.1.1", beats: 0.974 },
    });
    expect(recording.agent.call("stop", [], AGENT)).toMatchObject({
      ok: true,
      passes: 1,
    });
  });

  it("records the notes played into each armed MIDI track: a MIDI take on a take lane, comped onto the track's lane, one step", async () => {
    const {
      history,
      lane,
      later,
      notesOf,
      played,
      recording,
      sources,
      takeLanes,
      transport,
    } = song({ armed: ["keys"] });
    transport.seek(4);
    expect(recording.record()).toMatchObject({ ok: true, tracks: ["Keys"] });
    await started();
    later(0.5);
    played.press(60, 0.5);
    later(0.25);
    played.press(64);
    later(0.25);
    played.release(60);
    later(0.5);
    // The key still held ends where the recording stops.
    recording.stop();
    expect(recording.get()).toMatchObject({ passes: 1, recording: false });
    expect(played.stopped()).toBe(1);
    const [take] = takeLanes("keys");
    expect(
      lane(take as string).map(([start, length]) => [start, length])
    ).toEqual([[4, 3]]);
    expect(
      sources.source(lane(take as string)[0]?.[2] as string)
    ).toMatchObject({
      kind: "midi",
      length: 3,
    });
    expect(notesOf(take as string)).toEqual([
      [60, 1, 1, 0.5],
      [64, 1.5, 1.5, 0.8],
    ]);
    expect(lane("keys").map(([start, length]) => [start, length])).toEqual([
      [4, 3],
    ]);
    history.undo();
    expect(takeLanes("keys")).toEqual([]);
    expect(lane("keys")).toEqual([]);
  });

  it("REC-009: with record quantization, each note starts on the grid as it is written, as long as it was held", async () => {
    const { later, notesOf, played, recording, takeLanes, transport } = song({
      armed: ["keys"],
    });
    expect(recording.agent.call("quantize", [0.5], AGENT)).toMatchObject({
      ok: true,
      quantize: 0.5,
    });
    expect(recording.setQuantize(8).ok).toBe(false);
    transport.seek(4);
    recording.record();
    await started();
    later(0.15);
    played.press(60, 0.5);
    later(0.2);
    played.release(60);
    later(0.15);
    recording.stop();
    const [take] = takeLanes("keys");
    expect(
      notesOf(take as string)?.map((note) => note.map(roundedBeat))
    ).toEqual([[60, 0.5, 0.4, 0.5]]);
  });

  it("REC-009: with overdub, the notes played go into the MIDI clip they are played over, and those over none make a take there, one step", async () => {
    const riff: Item = {
      id: "riff",
      lane: "keys",
      length: 4,
      source: "riff-notes",
      start: 4,
    };
    const {
      history,
      lane,
      later,
      played,
      recording,
      sources,
      takeLanes,
      transport,
    } = song({ armed: ["keys"], items: [riff] });
    sources.add({
      id: "riff-notes",
      kind: "midi",
      length: 4,
      notes: [{ id: "n1", lane: "60", length: 1, start: 0, velocity: 0.5 }],
    });
    expect(recording.agent.call("overdub", [true], AGENT).ok).toBe(true);
    transport.seek(4);
    recording.record();
    await started();
    later(0.5);
    played.press(67, 0.7);
    later(0.5);
    played.release(67);
    later(1.5);
    played.press(72, 0.9);
    later(0.25);
    played.release(72);
    later(0.25);
    recording.stop();
    const notes = () =>
      (sources.source("riff-notes") as MidiSource).notes.map((note) =>
        [Number(note.lane), note.start, note.length].map(roundedBeat)
      );
    expect(notes()).toEqual([
      [60, 0, 1],
      [67, 1, 1],
    ]);
    // The note past the clip's end is a take of its own, from where it was played to the end of the pass, the clip left whole.
    expect(takeLanes("keys")).toHaveLength(1);
    expect(
      lane("keys").map(([start, length]) => [
        roundedBeat(start as number),
        roundedBeat(length as number),
      ])
    ).toEqual([
      [4, 4],
      [9, 1],
    ]);
    history.undo();
    expect(notes()).toEqual([[60, 0, 1]]);
    expect(takeLanes("keys")).toEqual([]);
  });

  it("REC-009: with overdub, the notes over no clip make a take in each gap, cut where the next clip starts", () => {
    const note = (start: number, end: number) => ({
      end,
      pitch: 60,
      start,
      velocity: 1,
    });
    expect(
      gapsOf([note(9, 9.5), note(1, 3), note(2, 2.5)], [2.5, 4], 10)
    ).toEqual([
      { at: 1, end: 2.5, notes: [note(1, 3), note(2, 2.5)] },
      { at: 9, end: 10, notes: [note(9, 9.5)] },
    ]);
  });

  it("writes nothing of a pass with no note played", async () => {
    const { later, lane, recording, takeLanes } = song({ armed: ["keys"] });
    recording.record();
    await started();
    later(1);
    recording.stop();
    expect(recording.get().passes).toBe(0);
    expect(takeLanes("keys")).toEqual([]);
    expect(lane("keys")).toEqual([]);
  });

  it("makes a take of the notes of each turn of the loop, a key held across the turn split at it", async () => {
    const {
      history,
      later,
      lane,
      notesOf,
      played,
      recording,
      takeLanes,
      transport,
    } = song({ armed: ["keys"] });
    transport.loop(0, 4);
    transport.seek(0);
    recording.record();
    await started();
    played.press(60);
    later(1);
    played.press(67);
    // Past the loop's end: the clock turned, the pass written at the next note.
    later(1.25);
    played.release(67);
    later(0.25);
    recording.stop();
    expect(recording.get().passes).toBe(2);
    const [first, second] = takeLanes("keys");
    expect(notesOf(first as string)).toEqual([
      [60, 0, 4, 0.8],
      [67, 2, 2, 0.8],
    ]);
    expect(
      lane(second as string).map(([start, length]) => [start, length])
    ).toEqual([[0, 1]]);
    expect(notesOf(second as string)).toEqual([
      [67, 0, 0.5, 0.8],
      [60, 0, 1, 0.8],
    ]);
    history.undo();
    expect(takeLanes("keys")).toEqual([first]);
  });

  it("turns the loop on the clock with no note played, a key held from the last turn", async () => {
    const { later, notesOf, played, recording, takeLanes, transport } = song({
      armed: ["keys"],
    });
    transport.loop(0, 2);
    transport.seek(0);
    recording.record();
    await started();
    played.press(62);
    // The recording looks where the transport is on its own, as it plays.
    const ticks = () => new Promise((resolve) => setTimeout(resolve, 60));
    later(0.9);
    await ticks();
    later(0.35);
    await ticks();
    expect(recording.get().passes).toBe(1);
    expect(notesOf(takeLanes("keys")[0] as string)).toEqual([[62, 0, 2, 0.8]]);
    expect(recording.notes()).toMatchObject({ at: 0, length: 0.5 });
    recording.stop();
  });

  it("counts a turn of the loop its timers missed, held back longer than the loop lasts, as in a hidden tab", async () => {
    const { later, notesOf, played, recording, takeLanes, transport } = song({
      armed: ["keys"],
    });
    transport.loop(0, 4);
    transport.seek(0);
    recording.record();
    await started();
    later(0.5);
    played.press(60);
    later(0.5);
    played.release(60);
    // More than a turn with nothing looking: the next note comes at beat 2.5, past where the last was.
    later(2.25);
    played.press(64);
    later(0.25);
    played.release(64);
    recording.stop();
    expect(recording.get().passes).toBe(2);
    const [first, second] = takeLanes("keys");
    expect(notesOf(first as string)).toEqual([[60, 1, 1, 0.8]]);
    expect(notesOf(second as string)).toEqual([[64, 2.5, 0.5, 0.8]]);
  });

  it("with punch in takes no note before the loop's start, and with punch out stops at its end", async () => {
    const { later, lane, played, recording, transport, notesOf } = song({
      armed: ["keys"],
    });
    transport.loop(4, 6);
    transport.loop(false);
    transport.punch("in", true);
    transport.punch("out", true);
    transport.seek(3);
    recording.record();
    await started();
    played.press(60);
    later(1);
    played.press(64);
    later(0.5);
    played.release(64);
    later(1);
    played.press(67);
    expect(recording.get()).toMatchObject({ passes: 1, recording: false });
    expect(transport.state().playing).toBe(true);
    expect(lane("keys").map(([start, length]) => [start, length])).toEqual([
      [4, 2],
    ]);
    expect(notesOf("keys")).toEqual([[64, 1, 1, 0.8]]);
  });

  it("records an audio and a MIDI track together, each turn of the loop one step", async () => {
    const {
      fed,
      history,
      later,
      lane,
      played,
      recording,
      takeLanes,
      transport,
    } = song({ armed: ["drums", "keys"] });
    transport.loop(0, 4);
    transport.seek(0);
    expect(recording.record()).toMatchObject({ tracks: ["Drums", "Keys"] });
    await started();
    played.press(60);
    later(1);
    played.release(60);
    // The clock turns first, the sound's turn after.
    later(1.25);
    fed.push(4 * BEAT);
    expect(recording.get().passes).toBe(1);
    expect(takeLanes("drums")).toHaveLength(1);
    expect(takeLanes("keys")).toHaveLength(1);
    expect(lane("keys").map(([start, length]) => [start, length])).toEqual([
      [0, 4],
    ]);
    history.undo();
    expect(takeLanes("drums")).toEqual([]);
    expect(takeLanes("keys")).toEqual([]);
    recording.stop();
  });

  it("writes the notes of a turn alone when the sound's turn came first", async () => {
    const { fed, later, played, recording, takeLanes, transport } = song({
      armed: ["drums", "keys"],
    });
    transport.loop(0, 4);
    transport.seek(0);
    recording.record();
    await started();
    played.press(60);
    later(1.75);
    fed.push(4 * BEAT);
    expect(recording.get().passes).toBe(1);
    expect(takeLanes("keys")).toEqual([]);
    later(0.5);
    played.release(60);
    expect(recording.get().passes).toBe(2);
    expect(takeLanes("keys")).toHaveLength(1);
    recording.stop();
  });

  it("is an agent's for notes too: it reads the MIDI tracks armed and the notes as they come", async () => {
    const { later, played, recording, transport } = song({
      armed: ["drums", "keys"],
    });
    transport.seek(4);
    expect(recording.agent.read()).toMatchObject({ armed: ["Drums", "Keys"] });
    recording.agent.call("record", [], AGENT);
    await started();
    played.press(60);
    later(0.5);
    played.press(64);
    expect(recording.agent.read()).toMatchObject({
      notes: { at: "2.1.1", beats: 1, played: 2 },
      recording: true,
    });
    expect(recording.notes()).toMatchObject({
      at: 4,
      notes: [
        { at: 0, length: 1, pitch: 60 },
        { at: 1, length: 0, pitch: 64 },
      ],
      tracks: ["keys"],
    });
    recording.agent.call("stop", [], AGENT);
    expect(recording.notes()).toBeNull();
  });
});

describe("recording while the transport is moved, or its loop or its tempo changed", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("moved, ends the take where the transport had come and starts another where it goes, the notes one step with the sound", async () => {
    const {
      history,
      notesOf,
      played,
      recording,
      run,
      takeLanes,
      takesOf,
      transport,
    } = song({ armed: ["drums", "keys"] });
    recording.record();
    await started();
    played.press(60);
    run(0.5);
    played.release(60);
    run(0.5);
    transport.seek(16);
    run(0.5);
    played.press(64);
    run(0.5);
    recording.stop();
    expect(takesOf()).toEqual([
      [0, 2, 0, 999],
      [16, 2, 1000, 1999],
    ]);
    expect(takesOf("keys")).toEqual([
      [0, 2],
      [16, 2],
    ]);
    const [first, second] = takeLanes("keys");
    expect(notesOf(first as string)).toEqual([[60, 0, 1, 0.8]]);
    expect(notesOf(second as string)).toEqual([[64, 1, 1, 0.8]]);
    expect(recording.get().passes).toBe(2);
    history.undo();
    expect(takesOf()).toEqual([[0, 2, 0, 999]]);
    expect(takesOf("keys")).toEqual([[0, 2]]);
  });

  it("moved back, it does the same, a key held split where the transport left", async () => {
    const { notesOf, played, recording, run, takeLanes, takesOf, transport } =
      song({ armed: ["drums", "keys"] });
    transport.seek(16);
    recording.record();
    await started();
    run(0.5);
    played.press(60);
    run(0.5);
    transport.seek(0);
    run(0.5);
    played.release(60);
    run(0.5);
    recording.stop();
    expect(takesOf()).toEqual([
      [16, 2, 0, 999],
      [0, 2, 1000, 1999],
    ]);
    const [first, second] = takeLanes("keys");
    expect(notesOf(first as string)).toEqual([[60, 1, 1, 0.8]]);
    expect(notesOf(second as string)).toEqual([[60, 0, 1, 0.8]]);
  });

  it("moved, keeps in each take what was played in it, however late the sound comes", async () => {
    const { recording, run, takesOf, transport } = song({ latency: 0.25 });
    recording.record();
    await started();
    run(1);
    transport.seek(16);
    run(1);
    recording.stop();
    expect(takesOf()).toEqual([
      [0, 2, 250, 1249],
      [16, 1.5, 1250, 1999],
    ]);
  });

  it("starts each take when the play leaves, which what plays it may have wait where it begins", async () => {
    const { recording, run, takesOf, transport } = song();
    // As a player does, which hears of a play after the recording.
    transport.subscribe(() => transport.hold(0.25));
    recording.record();
    await started();
    run(1.25);
    transport.seek(16);
    run(1.25);
    recording.stop();
    expect(takesOf()).toEqual([
      [0, 2, 250, 1249],
      [16, 2, 1500, 2499],
    ]);
  });

  it("starts the take when the play leaves, sooner than it first said: what plays it was ready", async () => {
    const { recording, run, takesOf, transport } = song();
    const unsubscribe = transport.subscribe(() => transport.hold(1));
    recording.record();
    unsubscribe();
    await started();
    run(0.5);
    transport.hold(0.25);
    run(1.25);
    recording.stop();
    expect(takesOf()).toEqual([[0, 2, 750, 1749]]);
  });

  /** Two beats recorded, `change`, then four more, a key held all along: the takes of sound and of notes. */
  const through = async (
    change: (transport: ReturnType<typeof song>["transport"]) => void,
    looping = false
  ) => {
    const { played, recording, run, takesOf, transport } = song({
      armed: ["drums", "keys"],
    });
    if (looping) {
      transport.loop(0, 4);
    }
    recording.record();
    await started();
    played.press(60);
    run(1);
    change(transport);
    run(2);
    recording.stop();
    return { notes: takesOf("keys"), sound: takesOf() };
  };

  it("its loop switched off, or moved further, goes on in the same take", async () => {
    const whole = { notes: [[0, 6]], sound: [[0, 6, 0, 2999]] };
    expect(await through((transport) => transport.loop(false), true)).toEqual(
      whole
    );
    expect(
      await through((transport) => transport.moveLoop(0, 8), true)
    ).toEqual(whole);
  });

  it("its loop switched on, turns at its end: a take for each turn", async () => {
    expect(await through((transport) => transport.loop(0, 4))).toEqual({
      notes: [
        [0, 4],
        [0, 2],
      ],
      sound: [
        [0, 4, 0, 1999],
        [0, 2, 2000, 2999],
      ],
    });
  });

  it("its loop changed while the sound of its last turn still comes, ends that take at the turn", async () => {
    const { recording, run, takesOf, transport } = song({ latency: 0.25 });
    transport.loop(0, 4);
    recording.record();
    await started();
    // A quarter of a beat past the turn, the sound a quarter of a second behind.
    run(2.125);
    transport.loop(false);
    run(2);
    recording.stop();
    expect(takesOf()).toEqual([
      [0, 4, 250, 2249],
      [0, 3.75, 2250, 4124],
    ]);
  });

  it("its tempo changed, the take goes through the change, its beats the song's", async () => {
    const { played, recording, run, sources, takesOf, transport } = song({
      armed: ["drums", "keys"],
    });
    recording.record();
    await started();
    played.press(60);
    run(1);
    transport.tempo.set(60);
    run(2);
    recording.stop();
    expect(takesOf()).toEqual([[0, 4, 0, 2999]]);
    expect(takesOf("keys")).toEqual([[0, 4]]);
    expect(sources.get()[0]).toMatchObject({
      tempi: [
        { at: 0, bpm: 120 },
        { at: 2, bpm: 60 },
      ],
      tempo: 120,
    });
  });

  it("a tempo changed inside a ramp, the take keeps the beats of the ramp it went through", async () => {
    const { meter, recording, run, takesOf, transport } = song();
    meter.tempo("2.1", 120);
    meter.tempo("4.1", 60);
    meter.ramp("2.1", true);
    transport.seek("2.1");
    recording.record();
    await started();
    run(2);
    // Where the ramp goes, almost half of it played.
    meter.tempo("4.1", 100);
    run(1);
    const played = transport.beat() - 4;
    recording.stop();
    expect(takesOf()).toEqual([[4, roundedBeat(played), 0, 2999]]);
  });

  it("its tempo changed in a turn of the loop, the next turn is at the new one all along", async () => {
    const { played, recording, run, sources, takesOf, transport } = song({
      armed: ["drums", "keys"],
    });
    transport.loop(0, 4);
    recording.record();
    await started();
    played.press(60);
    run(1);
    transport.tempo.set(60);
    // Two beats to the turn, then three.
    run(5);
    recording.stop();
    expect(takesOf()).toEqual([
      [0, 4, 0, 2999],
      [0, 3, 3000, 5999],
    ]);
    expect(takesOf("keys")).toEqual([
      [0, 4],
      [0, 3],
    ]);
    const sounds = sources.get().filter((source) => source.kind === "audio");
    expect(sounds[1]).toMatchObject({ tempo: 60 });
    expect(sounds[1]).not.toHaveProperty("tempi");
  });

  it("its tempo dragged, follows it as it goes, committed or not", async () => {
    const { recording, run, takesOf, transport } = song();
    recording.record();
    await started();
    run(1);
    transport.tempo.begin();
    transport.tempo.set(60);
    run(1);
    transport.tempo.set(120);
    transport.tempo.end();
    run(1);
    recording.stop();
    // Two beats, one, then two more.
    expect(takesOf()).toEqual([[0, 5, 0, 2999]]);
  });

  it("its tempo dragged on a transport that waits for it, counts at the one it ran at until it is let go", async () => {
    const { recording, run, takesOf, transport } = song({
      tempoOnCommit: true,
    });
    recording.record();
    await started();
    run(1);
    transport.tempo.begin();
    transport.tempo.set(60);
    run(1);
    transport.tempo.end();
    run(1);
    recording.stop();
    // Two beats, two more, then one.
    expect(takesOf()).toEqual([[0, 5, 0, 2999]]);
  });

  it("a tempo written in the song behind where it plays is heard from where it is", async () => {
    const { meter, recording, run, sources, takesOf } = song();
    recording.record();
    await started();
    run(1.5);
    meter.tempo("1.3", 60);
    run(1);
    recording.stop();
    expect(takesOf()).toEqual([[0, 4, 0, 2499]]);
    expect(sources.get()[0]).toMatchObject({
      tempi: [
        { at: 0, bpm: 120 },
        { at: 3, bpm: 60 },
      ],
    });
  });

  it("moved while its input starts, takes from where it goes, and leaves what was there before", async () => {
    const { lane, later, recording, run, takesOf, transport } = song({
      items: [
        {
          id: "beat",
          lane: "drums",
          length: 4,
          name: "Beat",
          source: "loop",
          start: 4,
        },
      ],
    });
    recording.record();
    later(0.5);
    transport.seek(16);
    // A beat before the input starts, silent in the take.
    later(0.5);
    await started();
    run(0.5);
    recording.stop();
    expect(takesOf()).toEqual([[16, 2, 0, 499]]);
    expect(lane("drums").map(([start, length]) => [start, length])).toEqual([
      [4, 4],
      [16, 2],
    ]);
  });

  it("moved while it counts in, takes from where it goes", async () => {
    jest.useFakeTimers();
    const { later, played, recording, run, takesOf, transport } = song({
      armed: ["drums", "keys"],
    });
    transport.countIn(true);
    recording.record();
    await settled();
    transport.seek(16);
    later(2);
    jest.advanceTimersByTime(2000);
    played.press(60);
    run(1);
    recording.stop();
    expect(takesOf()).toEqual([[16, 2, 0, 999]]);
    expect(takesOf("keys")).toEqual([[16, 2]]);
  });

  it("moved while it waits for the punch in, still starts there", async () => {
    const { played, recording, run, takesOf, transport } = song({
      armed: ["drums", "keys"],
    });
    transport.loop(8, 12);
    transport.loop(false);
    transport.punch("in", true);
    recording.record();
    await started();
    run(1);
    transport.seek(6);
    run(0.5);
    expect(recording.get().phase).toBe("waiting");
    run(0.5);
    played.press(60);
    run(1);
    recording.stop();
    expect(takesOf()).toEqual([[8, 2, 2000, 2999]]);
    expect(takesOf("keys")).toEqual([[8, 2]]);
  });

  it("moved to the punch in, takes from there at once, the clock moving on as it is read", async () => {
    const { creep, played, recording, run, takesOf, transport } = song({
      armed: ["drums", "keys"],
    });
    transport.loop(4, 8);
    transport.punch("in", true);
    recording.record();
    await started();
    run(0.5);
    creep();
    transport.seek(4);
    played.press(60);
    run(1);
    recording.stop();
    expect(takesOf()).toEqual([[4, 2, 500, 1499]]);
    expect(takesOf("keys")).toEqual([[4, 2]]);
  });

  it("waits for the punch in where the loop is moved, as fast as the song goes", async () => {
    const { played, recording, run, takesOf, transport } = song({
      armed: ["drums", "keys"],
    });
    transport.loop(8, 12);
    transport.loop(false);
    transport.punch("in", true);
    recording.record();
    await started();
    run(1);
    transport.moveLoop(4, 8);
    run(0.5);
    transport.tempo.set(60);
    run(1);
    played.press(60);
    run(1);
    recording.stop();
    expect(takesOf()).toEqual([[4, 1, 2500, 3499]]);
    expect(takesOf("keys")).toEqual([[4, 1]]);
  });

  it("its input starting after the punch in, takes from the punch in, and leaves what is before it", async () => {
    const { later, recording, run, takesOf, transport } = song();
    transport.loop(4, 8);
    transport.loop(false);
    transport.punch("in", true);
    transport.seek(2);
    recording.record();
    later(1.5);
    await started();
    run(0.5);
    recording.stop();
    expect(takesOf()).toEqual([[4, 2, 0, 499]]);
  });

  it("its input starting after the loop turned, takes from where it was asked in the turn going on, or from where the transport is before that", async () => {
    const past = song();
    past.transport.loop(0, 4);
    past.transport.seek(2);
    past.recording.record();
    // Two beats to the turn, and three more: a beat past where it was asked.
    past.later(2.5);
    await started();
    past.run(1);
    past.recording.stop();
    expect(past.takesOf()).toEqual([
      [2, 2, 0, 499],
      [0, 1, 500, 999],
    ]);

    const before = song();
    before.transport.loop(0, 4);
    before.transport.seek(2);
    before.recording.record();
    before.later(1.5);
    await started();
    before.run(1);
    before.recording.stop();
    expect(before.takesOf()).toEqual([[1, 2, 0, 999]]);
  });

  it("asked while the loop goes round, takes from where it is asked", async () => {
    const { later, played, recording, run, takesOf, transport } = song({
      armed: ["drums", "keys"],
    });
    transport.loop(0, 4);
    transport.play();
    // Two turns and two beats.
    later(5);
    recording.record();
    await started();
    played.press(60);
    run(1.5);
    recording.stop();
    expect(takesOf()).toEqual([
      [2, 2, 0, 999],
      [0, 1, 1000, 1499],
    ]);
    expect(takesOf("keys")).toEqual([
      [2, 2],
      [0, 1],
    ]);
  });

  it("stopped with a transport that goes back to its start marker, keeps the notes with the sound", async () => {
    const { notesOf, played, recording, run, takesOf, transport } = song({
      armed: ["drums", "keys"],
      returns: true,
    });
    transport.seek(4);
    recording.record();
    await started();
    run(0.5);
    played.press(60);
    run(0.5);
    transport.stop();
    expect(transport.beat()).toBe(4);
    expect(recording.get()).toMatchObject({ passes: 1, recording: false });
    expect(takesOf()).toEqual([[4, 2, 0, 999]]);
    expect(takesOf("keys")).toEqual([[4, 2]]);
    expect(notesOf("keys")).toEqual([[60, 1, 1, 0.8]]);
  });

  it("counts a turn of the loop through the song's tempo changes", async () => {
    const { meter, played, recording, run, takesOf, transport } = song({
      armed: ["drums", "keys"],
    });
    meter.tempo("3.1", 60);
    transport.loop(8, 12);
    transport.seek(8);
    recording.record();
    await started();
    played.press(60);
    run(6);
    recording.stop();
    expect(takesOf()).toEqual([
      [8, 4, 0, 3999],
      [8, 2, 4000, 5999],
    ]);
    expect(takesOf("keys")).toEqual([
      [8, 4],
      [8, 2],
    ]);
  });

  it("counts the moment its input took, and the way to the punch in, through the song's tempo changes", async () => {
    const late = song();
    late.meter.tempo("3.1", 60);
    late.transport.seek(8);
    late.recording.record();
    late.later(3);
    await started();
    late.run(1);
    late.recording.stop();
    expect(late.takesOf()).toEqual([[8, 4, 0, 999]]);

    const punched = song();
    punched.meter.tempo("3.1", 60);
    punched.transport.loop(12, 16);
    punched.transport.loop(false);
    punched.transport.punch("in", true);
    punched.transport.seek(6);
    punched.recording.record();
    await started();
    // Two beats at 120, four at 60, then two more.
    punched.run(7);
    punched.recording.stop();
    expect(punched.takesOf()).toEqual([[12, 2, 5000, 6999]]);
  });

  it("punched out, waits for the sound still to come, the notes written with it", async () => {
    const { fed, played, recording, run, takesOf, transport } = song({
      armed: ["drums", "keys"],
      latency: 0.25,
    });
    transport.loop(0, 4);
    transport.loop(false);
    transport.punch("out", true);
    recording.record();
    await started();
    played.press(60);
    run(2);
    // Past the punch out: no note is taken any more.
    played.press(64);
    expect(recording.get()).toMatchObject({ passes: 0, recording: true });
    run(0.25);
    expect(recording.get()).toMatchObject({ passes: 1, recording: false });
    expect(takesOf()).toEqual([[0, 4, 250, 2249]]);
    expect(takesOf("keys")).toEqual([[0, 4]]);
    expect([fed.stopped(), played.stopped()]).toEqual([1, 1]);
  });

  it("writes the notes with the sound of a first turn shorter than the loop, one step", async () => {
    const { played, recording, run, takesOf, transport } = song({
      armed: ["drums", "keys"],
    });
    transport.loop(0, 4);
    transport.seek(3);
    recording.record();
    await started();
    played.press(60);
    run(1);
    expect(recording.get().passes).toBe(1);
    recording.stop();
    expect(takesOf()).toEqual([
      [3, 1, 0, 499],
      [0, 1, 500, 999],
    ]);
    expect(takesOf("keys")).toEqual([
      [3, 1],
      [0, 1],
    ]);
  });
});

/** Four bars of notes, C2 to C7, with `items` in them, a transport over a meter as long, and a recording of the notes played into them. */
function melody(
  options: { items?: Item[]; refuse?: string; returns?: boolean } = {}
) {
  const meter = createMeter({ length: 16 });
  const notes = createSequence(
    {
      id: "melody",
      kind: "notes",
      label: "Melody",
      length: 16,
      range: { max: 96, min: 36 },
      step: 0.25,
    },
    { items: options.items ?? [] }
  );
  const history = createModelHistory();
  history.track(notes);
  let now = 0;
  const transport = createTransport({
    clock: () => now,
    meter,
    returns: options.returns,
  });
  const played = fakeNotes();
  const refused: NoteInput = {
    start: () => Promise.reject(new Error(options.refuse)),
  };
  const recording = createNoteRecording({
    input: options.refuse ? refused : played.input,
    sequence: notes,
    transport,
  });
  return {
    history,
    /** Moves the transport's clock on by so many seconds. */
    later: (seconds: number) => {
      now += seconds;
    },
    played,
    recording,
    transport,
    /** The notes: pitch, start, length, velocity. */
    written: () =>
      notes
        .get()
        .map((note) => [
          Number(note.lane),
          note.start,
          note.length,
          note.velocity,
        ]),
  };
}

describe("recording notes into a sequence of notes", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("adds the notes played from the position to those there, the pass one step, a key held ending where it stops", async () => {
    const { history, later, played, recording, transport, written } = melody({
      items: [{ id: "a", lane: "60", length: 1, start: 0, velocity: 1 }],
    });
    transport.seek(4);
    expect(recording.record(AGENT)).toMatchObject({
      ok: true,
      recording: true,
    });
    expect(transport.state().playing).toBe(true);
    await started();
    later(0.5);
    played.press(64, 0.5);
    later(0.25);
    played.press(67);
    later(0.25);
    played.release(64);
    later(0.5);
    expect(recording.stop(AGENT)).toMatchObject({ ok: true, passes: 1 });
    expect(played.stopped()).toBe(1);
    // It plays on.
    expect(transport.state().playing).toBe(true);
    expect(written()).toEqual([
      [60, 0, 1, 1],
      [64, 5, 1, 0.5],
      [67, 5.5, 1.5, 0.8],
    ]);
    history.undo();
    expect(written()).toEqual([[60, 0, 1, 1]]);
    transport.stop();
  });

  it("makes each turn of the loop a pass, one step each, a key held across the turn split at it", async () => {
    const { history, later, played, recording, transport, written } = melody();
    transport.loop(0, 4);
    recording.record();
    await started();
    later(1);
    played.press(60);
    // Past the loop's end: round again, at beat 1.
    later(1.5);
    played.release(60);
    later(0.5);
    recording.stop();
    expect(recording.get().passes).toBe(2);
    expect(written()).toEqual([
      [60, 0, 1, 0.8],
      [60, 2, 2, 0.8],
    ]);
    history.undo();
    expect(written()).toEqual([[60, 2, 2, 0.8]]);
    transport.stop();
  });

  it("waits for the count-in: a key played during it is not taken", async () => {
    jest.useFakeTimers();
    const { later, played, recording, transport, written } = melody();
    transport.countIn(true);
    recording.record();
    expect(transport.state()).toMatchObject({ counting: true, playing: false });
    await settled();
    played.press(60);
    played.release(60);
    expect(recording.get()).toMatchObject({
      phase: "counting",
      recording: true,
    });
    // Its bar, two seconds at 120 BPM: then it plays from the start.
    later(2);
    jest.advanceTimersByTime(2000);
    expect(recording.get().phase).toBe("recording");
    played.press(64);
    later(0.5);
    played.release(64);
    recording.stop();
    expect(written()).toEqual([[64, 0, 1, 0.8]]);
    transport.stop();
  });

  it("leaves out a note it has no row for, and stops with the transport at the end, the key held ending there", async () => {
    jest.useFakeTimers();
    const { later, played, recording, transport, written } = melody();
    transport.seek(15);
    recording.record();
    await settled();
    played.press(30);
    played.press(72);
    later(1);
    jest.advanceTimersByTime(1000);
    expect(transport.state()).toMatchObject({ playing: false });
    expect(recording.get()).toMatchObject({ passes: 1, recording: false });
    expect(written()).toEqual([[72, 15, 1, 0.8]]);
  });

  it("records from the start when the transport is at its end", async () => {
    const { later, played, recording, transport, written } = melody();
    transport.seek(16);
    recording.record();
    await started();
    played.press(60);
    later(0.5);
    played.release(60);
    recording.stop();
    expect(written()).toEqual([[60, 0, 1, 0.8]]);
    transport.stop();
  });

  it("moved, ends a pass where the transport had come and starts another where it goes, a step each", async () => {
    const { history, later, played, recording, transport, written } = melody();
    recording.record();
    await started();
    played.press(60);
    later(1);
    transport.seek(8);
    later(0.5);
    played.release(60);
    recording.stop();
    expect(recording.get().passes).toBe(2);
    expect(written()).toEqual([
      [60, 0, 2, 0.8],
      [60, 8, 1, 0.8],
    ]);
    history.undo();
    expect(written()).toEqual([[60, 0, 2, 0.8]]);
    transport.stop();
  });

  it("follows the loop as it is changed: on in the same pass once it is off, a pass a turn once it is on", async () => {
    const off = melody();
    off.transport.loop(0, 4);
    off.recording.record();
    await started();
    off.played.press(60);
    off.later(1);
    off.transport.loop(false);
    off.later(2);
    off.recording.stop();
    expect(off.written()).toEqual([[60, 0, 6, 0.8]]);
    off.transport.stop();

    const on = melody();
    on.recording.record();
    await started();
    on.played.press(60);
    on.later(1);
    on.transport.loop(0, 4);
    on.later(2);
    on.recording.stop();
    expect(on.written()).toEqual([
      [60, 0, 4, 0.8],
      [60, 0, 2, 0.8],
    ]);
    on.transport.stop();
  });

  it("moved while it counts in, or while its input starts, takes the notes from where it goes", async () => {
    const starting = melody();
    starting.recording.record();
    starting.later(0.5);
    starting.transport.seek(8);
    await started();
    starting.played.press(60);
    starting.later(0.5);
    starting.recording.stop();
    expect(starting.written()).toEqual([[60, 8, 1, 0.8]]);
    starting.transport.stop();

    jest.useFakeTimers();
    const counting = melody();
    counting.transport.countIn(true);
    counting.recording.record();
    await settled();
    counting.transport.seek(8);
    counting.later(2);
    jest.advanceTimersByTime(2000);
    counting.played.press(60);
    counting.later(0.5);
    counting.recording.stop();
    expect(counting.written()).toEqual([[60, 8, 1, 0.8]]);
    counting.transport.stop();
  });

  it("stopped with a transport that goes back to its start marker, keeps the notes", async () => {
    const { later, played, recording, transport, written } = melody({
      returns: true,
    });
    transport.seek(4);
    recording.record();
    await started();
    later(0.5);
    played.press(60);
    later(0.5);
    transport.stop();
    expect(transport.beat()).toBe(4);
    expect(written()).toEqual([[60, 5, 1, 0.8]]);
  });

  it("is an agent's: it records and stops, and reads the notes as they come", async () => {
    const { later, played, recording, transport } = melody();
    recording.agent.call("record", [], AGENT);
    await started();
    later(0.5);
    played.press(64);
    expect(recording.agent.read()).toEqual({
      notes: { at: "1.1.1", beats: 1, played: 1 },
      passes: 0,
      phase: "recording",
      recording: true,
    });
    later(0.5);
    recording.agent.call("stop", [], AGENT);
    expect(recording.agent.read()).toEqual({ passes: 1, recording: false });
    transport.stop();
  });

  it("says why its input did not start, and stops the transport it started", async () => {
    const { recording, transport } = melody({
      refuse: "No MIDI device found.",
    });
    recording.record();
    await started();
    expect(recording.get()).toMatchObject({
      error: "The MIDI input did not start: No MIDI device found.",
      recording: false,
    });
    expect(transport.state().playing).toBe(false);
  });
});
