import {
  arrangementFrame,
  type PlaybackState,
  playbackRuns,
  STOPPED,
  toFrames,
} from "@/lib/engine/playback";
import {
  type HeardNote,
  notesInRun,
  startOf,
  timeMapOf,
} from "@/models/arrangement/playback";
import type { Item, Sequence } from "@/models/sequence";
import type { Transport } from "@/models/transport";

/** How far ahead the steps are told, and how often the player wakes to tell them, in seconds and milliseconds. */
const AHEAD = 0.12;
const TICK = 25;

/** How far apart, in beats, the place the player plays and the transport's may be before it is a jump (a seek) and not a change of the loop or a switch. */
const JUMP = 0.01;

/** How far before the transport's position a play begins, in seconds: the transport has moved on a hair since it began, and the step it began on is due. */
const EARLY = 0.005;

/** The clock the steps are told on, and how late its speakers sound it: an `AudioContext` is one. */
export interface StepClock {
  readonly baseLatency?: number;
  readonly currentTime: number;
  readonly outputLatency?: number;
  readonly sampleRate: number;
}

/** How late the speakers sound what the clock plays, in seconds. */
const latencyOf = (clock: StepClock) =>
  clock.outputLatency || clock.baseLatency || 0;

/**
 * Plays a sequence of steps as a transport goes, round its loop: each step
 * told ahead of time with when it sounds on the clock (`play(step, at)`), so
 * a step is heard as the transport's position reaches it, the speakers' delay
 * taken off; a step a play begins on is told at once. A change of the tempo
 * or of the loop goes on from what is told already, so no step sounds twice;
 * a stop or a jump takes back what is told and not heard yet (`hush`), and a
 * jump plays on from the new place. The steps are read each time the player
 * wakes, so a step changed is heard on the next round; `heardAt` places each
 * one, late on an off-beat as a swing plays it. The clock is asked for when
 * the transport first plays, in the gesture that plays. Returns how to stop.
 */
export function createStepPlayer({
  clock,
  heardAt = (step) => step.start,
  hush,
  play,
  sequence,
  transport,
}: {
  /** The clock to tell the steps on, made when it is first asked for; none where there is no audio. */
  clock: () => StepClock | undefined;
  /** Where a step sounds, in beats: its start, or later, as a swing plays it; never past the next step's. @default its start */
  heardAt?: (step: Item) => number;
  /** Takes back the steps told and not heard yet. */
  hush: () => void;
  /** Sounds `step` at `at` on the clock, a time that may be a little gone already. */
  play: (step: Item, at: number) => void;
  sequence: Pick<Sequence, "get">;
  transport: Pick<Transport, "beat" | "state" | "subscribe" | "tempo">;
}) {
  let audio: StepClock | undefined;
  let state: PlaybackState = STOPPED;
  let bpm = transport.tempo.get() as number;
  let time = timeMapOf(bpm);
  // How far on the clock the steps are told.
  let told = 0;
  let timer: ReturnType<typeof setInterval> | undefined;

  /** The beat `state` plays at `at` on the clock, through `map`. */
  const beatAt = (
    at: number,
    rate: number,
    played: PlaybackState,
    map: typeof time
  ) => map.beat(arrangementFrame(played, toFrames(at, rate)) / rate);

  /** What plays from `at` on the clock, as the transport plays: the position the speakers sound at `at`, round the loop. */
  const stateFrom = (at: number, on: StepClock): PlaybackState => {
    const { loop, playing } = transport.state();
    const rate = on.sampleRate;
    const looped = loop.on && loop.end > loop.start;
    const ahead = at - on.currentTime + latencyOf(on);
    return {
      at: toFrames(at, rate),
      loop: looped
        ? [
            toFrames(time.seconds(loop.start), rate),
            toFrames(time.seconds(loop.end), rate),
          ]
        : null,
      playing,
      position: toFrames(
        startOf(time, transport.beat(), loop, playing ? ahead : 0),
        rate
      ),
    };
  };

  /** Tells the steps the next stretch of the clock plays, round the loop. */
  const tick = () => {
    if (!audio) {
      return;
    }
    const rate = audio.sampleRate;
    const until = audio.currentTime + AHEAD;
    if (until <= told) {
      return;
    }
    const from = toFrames(told, rate);
    const runs = playbackRuns(state, from, toFrames(until, rate) - from);
    told = until;
    if (runs.length === 0) {
      return;
    }
    const heard = new Map<HeardNote, Item>(
      sequence.get().map((step) => {
        const start = heardAt(step);
        return [
          {
            end: start + step.length,
            pitch: 0,
            start,
            velocity: step.velocity ?? 1,
          },
          step,
        ];
      })
    );
    const notes = [...heard.keys()].toSorted((a, b) => a.start - b.start);
    for (const run of runs) {
      const stretch = {
        at: run.position / rate,
        length: run.length / rate,
        when: (from + run.offset) / rate,
      };
      for (const { note, start } of notesInRun(notes, stretch, time)) {
        const step = heard.get(note);
        if (step) {
          play(step, start);
        }
      }
    }
  };

  /** Takes the transport's state over: from where the steps are told already, or from now on a play or a jump, what was told taken back. */
  const sync = () => {
    const { playing } = transport.state();
    // Where it is before the clock is made: making it (the first play's audio) takes a while the transport plays on.
    const began = transport.beat();
    audio ??= playing ? clock() : undefined;
    if (!audio) {
      return;
    }
    const on = audio;
    const rate = on.sampleRate;
    const was = { map: time, played: state };
    const tempo = transport.tempo.get() as number;
    const retimed = tempo !== bpm;
    if (retimed) {
      bpm = tempo;
      time = timeMapOf(tempo);
    }
    // A play begins where the speakers sound the transport's position, from where it was when the clock was asked for and a hair before: what is due before now sounds at once.
    const waited = Math.max(
      0,
      time.seconds(transport.beat()) - time.seconds(began)
    );
    const fresh = on.currentTime - latencyOf(on) - waited - EARLY;
    let from = was.played.playing ? Math.max(told, on.currentTime) : fresh;
    let next = stateFrom(from, on);
    const jumped =
      was.played.playing &&
      next.playing &&
      !retimed &&
      Math.abs(
        beatAt(from, rate, was.played, was.map) - beatAt(from, rate, next, time)
      ) > JUMP;
    if (jumped || (was.played.playing && !next.playing)) {
      hush();
    }
    if (jumped) {
      from = fresh;
      next = stateFrom(from, on);
    }
    state = next;
    told = from;
    if (!playing) {
      clearInterval(timer);
      timer = undefined;
      return;
    }
    tick();
    timer ??= setInterval(tick, TICK);
  };

  const stops = [
    // Each change of the transport comes as a change and its commit: the commit is enough.
    transport.subscribe((change) => {
      if (change.type === "commit") {
        sync();
      }
    }),
    // A tempo dragged moves the transport with no commit until it ends.
    transport.tempo.subscribe(sync),
  ];
  return {
    dispose: () => {
      clearInterval(timer);
      for (const stop of stops) {
        stop();
      }
    },
    /** Tells the steps of the next stretch of the clock, as its timer does every 25 ms: what a test or a measure drives. */
    tick,
  };
}
