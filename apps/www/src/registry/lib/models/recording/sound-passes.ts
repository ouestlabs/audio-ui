import {
  quartersAtSeconds,
  secondsAt,
  type TimelineTempoChange,
  tempoAt,
} from "@/registry/primitives/timeline/meter";
import type { AudioSource } from "../sources";
import type { Transport } from "../transport";
import type { LiveTake, RecordStream } from ".";
import { LEAST, type PassPlace, placeOf, tempiFrom } from "./passes";

/** A pass of sound, closed: where it starts, in beats, and the sound itself, the tempi its beats are counted at with it. */
export interface SoundPass {
  at: number;
  sound: Omit<AudioSource, "id">;
}

/** The sound being taken in passes as its samples come: what `createSoundPasses` returns. */
export interface SoundPasses {
  /** Ends the take, the input let go of: what came of the pass going on, `undefined` when nothing did. Nothing is taken after. */
  finish: () => SoundPass | undefined;
  /** Follows a change of the transport, as it is told of it: `sought` when it was moved, else its loop, its punch or its tempo. */
  follow: (sought: boolean) => void;
  /** The pass as a view draws it, its samples so far. */
  live: () => Omit<LiveTake, "tracks"> | null;
  /** Whether sound is taken: not before the punch in. */
  open: () => boolean;
  /** Whether the pass before the one the transport is in is still to be closed, its last samples on their way. */
  owes: () => boolean;
}

/** A pass as its samples come. */
interface Pass extends PassPlace, Pick<AudioSource, "tempi" | "tempo"> {
  /** Its samples, silent where none came. */
  channels: Float32Array[];
  /** How many samples it holds, the silent ones before the first included. */
  length: number;
  /** The sample of the input it starts at: below 0 when it began before the input did. */
  starts: number;
  /** Whether it starts at a punch in still to come. */
  waits: boolean;
}

/** A buffer holding `length` samples and room for `more`, grown by doubling. */
function grown(buffer: Float32Array, length: number, more: number) {
  if (length + more <= buffer.length) {
    return buffer;
  }
  const next = new Float32Array(Math.max(buffer.length * 2, length + more));
  next.set(buffer.subarray(0, length));
  return next;
}

/** Where a pass is once `samples` of it have come, in beats from its start. */
const beatsIn = (pass: Pass, samples: number, rate: number) =>
  quartersAtSeconds(samples / rate, pass.tempo, pass.tempi);

/**
 * The sound `stream` gives, taken in passes as the transport plays, placed by
 * its samples and not by the clock: from `from`, where a recording was asked,
 * the moment its input took to start silent, or the punch in, to the loop's
 * end when it loops or punches out there, else on and on (`placeOf`).
 *
 * The sound comes after the transport, as late as the input's latency and
 * `offset` say, in seconds. So the passes are a list: the transport is in the
 * last one, and the samples go into the first until they have all come. A
 * turn of the loop makes the next one, as does moving the transport; a loop,
 * a punch or a tempo changed changes the last one from there on. A pass
 * starts when the play leaves where it begins, which what plays it may have
 * wait (`transport.hold`).
 *
 * `closed` hears each pass once its samples came, `ended` that none follows
 * it, `changed` that a block came. No framework, no DOM.
 */
export function createSoundPasses(
  transport: Pick<
    Transport,
    "beat" | "clock" | "held" | "playedFrom" | "playedTo" | "state" | "turns"
  >,
  stream: RecordStream,
  {
    from,
    offset,
    tempi,
  }: {
    from: number;
    offset: number;
    /** The song's tempo before its first change, and its changes, as they are now. */
    tempi: () => { bpm: number; changes: readonly TimelineTempoChange[] };
  },
  on: {
    changed: () => void;
    closed: (pass: SoundPass) => void;
    ended: () => void;
  }
): SoundPasses {
  const { rate } = stream;
  /** The moment its first sample is the sound of, on the transport's clock. */
  const began = transport.clock() - (stream.latency ?? 0) - offset;
  /** The sample that is the sound of what the transport plays now, once `wait` seconds have passed. */
  const sampleNow = (wait = 0) => (transport.clock() + wait - began) * rate;
  /** The samples heard so far. */
  let heard = 0;
  /** The song's tempi, as the passes were counted through until now. */
  let song = tempi();
  /** Where the last pass leaves from, while its play may still wait there. */
  let leaving: number | undefined;

  /** A pass taken at `place`, the sample `starts` of the input its first. */
  const passAt = (place: PassPlace, starts: number, waits = false): Pass => ({
    ...place,
    ...tempiFrom(place.at, song.bpm, song.changes),
    channels: [],
    length: 0,
    starts,
    waits,
  });
  /** The pass of a play that leaves `left`, the transport at `now` since, or still waiting there for so many seconds. */
  const placed = (left: number, now: number, wait: number) => {
    const place = placeOf(left, transport.state());
    const secondsTo = (beat: number) => secondsAt(beat, song.bpm, song.changes);
    const starts =
      sampleNow(wait) + (secondsTo(place.until) - secondsTo(now)) * rate;
    return passAt(place, starts, place.until !== left);
  };
  const passes = [placed(from, transport.beat(), transport.held())];
  if (transport.held() > 0) {
    leaving = from;
  }

  const endOf = (pass: Pass) =>
    pass.starts + secondsAt(pass.end - pass.at, pass.tempo, pass.tempi) * rate;
  /** The turn of the loop after a pass, from its last sample on. */
  const turned = (pass: Pass) => {
    const { end, turnsTo } = pass;
    const at = turnsTo as number;
    return passAt({ at, end, turnsTo, until: at }, endOf(pass));
  };
  /** The pass the sound of `sample` goes into: the last one, the turns of the loop up to it made. */
  const reach = (sample: number) => {
    let last = passes.at(-1) as Pass;
    while (last.turnsTo !== undefined && Math.round(endOf(last)) <= sample) {
      last = turned(last);
      passes.push(last);
    }
    return last;
  };

  /** How far the transport has come in the last pass, in beats, the turns up to now made: 0 before it begins, none past its end. */
  const comeTo = () => {
    const here = Math.round(sampleNow());
    const last = reach(here);
    if (here >= Math.round(endOf(last))) {
      return;
    }
    return beatsIn(last, Math.max(0, here - Math.round(last.starts)), rate);
  };

  /** Places the last pass again while its play may still wait where it begins: what plays it may have had it wait longer, or less. */
  const settle = (now = transport.beat(), wait = transport.held()) => {
    const last = passes.at(-1);
    if (leaving === undefined || !last) {
      return;
    }
    if (last.length === 0 && transport.turns() === 0) {
      passes[passes.length - 1] = placed(leaving, now, wait);
    }
    if (wait === 0) {
      leaving = undefined;
    }
  };

  const taken = (pass: Pass): SoundPass => {
    const { at, channels, tempi: changes, tempo } = pass;
    const length = Math.min(
      pass.length,
      Math.round(endOf(pass)) - Math.round(pass.starts)
    );
    return {
      at,
      sound: {
        channels: channels.map((samples) => samples.slice(0, length)),
        kind: "audio",
        rate,
        tempo,
        ...(changes ? { tempi: changes } : {}),
      },
    };
  };

  /** Puts the samples of a block, the first of them the sample `first` of the input, into a pass up to the sample `until`. */
  const take = (
    pass: Pass,
    block: readonly Float32Array[],
    first: number,
    until: number
  ) => {
    const starts = Math.round(pass.starts);
    const next = Math.max(heard, starts);
    if (next >= until) {
      return;
    }
    const length = until - starts;
    pass.channels = block.map((samples, channel) => {
      const buffer = grown(
        pass.channels[channel] ?? new Float32Array(rate),
        pass.length,
        length - pass.length
      );
      buffer.set(samples.subarray(next - first, until - first), next - starts);
      return buffer;
    });
    pass.length = length;
  };

  const hear = (block: readonly Float32Array[]) => {
    settle();
    const first = heard;
    const until = first + (block[0]?.length ?? 0);
    while (passes[0]) {
      const [pass] = passes;
      const end = Math.round(endOf(pass));
      const upTo = Math.min(until, Math.max(heard, end));
      take(pass, block, first, upTo);
      heard = upTo;
      if (heard < end) {
        break;
      }
      // All its samples came: the next pass is the turn of the loop, or where the transport went.
      if (passes.length === 1 && pass.turnsTo !== undefined) {
        passes.push(turned(pass));
      }
      on.closed(taken(pass));
      passes.shift();
      if (passes.length === 0) {
        on.ended();
      }
    }
    if (passes.length > 0) {
      on.changed();
    }
  };
  stream.listen(hear);

  /** Counts the rest of a pass through the song's tempi as they are now, from `beats` after its start. */
  const retime = (pass: Pass, beats: number) => {
    const { tempi: after, tempo } = tempiFrom(
      pass.at + beats,
      song.bpm,
      song.changes
    );
    const before = (pass.tempi ?? [{ at: 0, bpm: pass.tempo }]).filter(
      (change) => change.at < beats - LEAST
    );
    // A ramp goes to the next change: cut there, it comes to the tempo it had come to, and no other.
    const cut = beats - LEAST;
    const come = before.at(-1)?.ramp
      ? [{ at: cut, bpm: tempoAt(cut, pass.tempo, pass.tempi) }]
      : [];
    const changes = [
      ...before,
      ...come,
      ...(after ?? [{ at: 0, bpm: tempo }]).map((change) => ({
        ...change,
        at: change.at + beats,
      })),
    ];
    pass.tempi = changes;
    pass.tempo = changes[0]?.bpm ?? tempo;
  };

  return {
    finish: () => {
      const [pass] = passes;
      passes.length = 0;
      leaving = undefined;
      stream.stop();
      return pass && pass.length > 0 ? taken(pass) : undefined;
    },
    follow: (sought) => {
      if (passes.length === 0) {
        return;
      }
      if (sought) {
        settle(transport.playedTo(), 0);
      } else {
        settle();
      }
      const beats = comeTo();
      if (beats === undefined) {
        // Punched out: only its last samples are still to come.
        return;
      }
      const last = passes.at(-1) as Pass;
      const { bpm, changes } = tempi();
      const retimed = bpm !== song.bpm || changes !== song.changes;
      song = { bpm, changes };
      const now = transport.beat();
      if (beats > 0 && !sought) {
        const { end, turnsTo } = placeOf(now, transport.state());
        last.end = end;
        last.turnsTo = turnsTo;
        if (retimed) {
          retime(last, beats);
        }
        return;
      }
      // Where it goes, or still on its way to where it starts.
      const left = sought ? transport.playedFrom() : (leaving ?? now);
      const next = placed(left, now, transport.held());
      if (beats > 0) {
        last.end = last.at + beats;
        last.turnsTo = undefined;
        passes.push(next);
      } else {
        passes[passes.length - 1] = next;
      }
      if (sought) {
        // What plays it hears of the move after this, and may have it wait.
        leaving = left;
        queueMicrotask(settle);
      }
    },
    live: () => {
      const [pass] = passes;
      if (!pass) {
        return null;
      }
      const { at, channels, length, tempo } = pass;
      return {
        at,
        channels,
        length,
        rate:
          length > 0
            ? length / beatsIn(pass, length, rate)
            : (rate * 60) / tempo,
      };
    },
    open: () => {
      const pass = passes.at(0);
      return pass ? !(pass.waits && heard < pass.starts) : false;
    },
    owes: () => {
      if (passes.length > 0) {
        reach(Math.round(sampleNow()));
      }
      return passes.length > 1;
    },
  };
}
