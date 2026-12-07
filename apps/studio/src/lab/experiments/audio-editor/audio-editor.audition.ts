import type {
  WaveformAudition,
  WaveformEdit,
} from "@/components/audio-ui/waveform/core";

/** The most that is heard of an edit at once, in seconds: audio.js's. */
const HEARD = 2;

/** What is heard before the moment held, in seconds, so it comes in its place. */
const LEAD = 0.5;

/** The stretch heard, `[from, to]` in seconds of the sound edited. */
export type Heard = readonly [number, number];

/** The stretch to hear of an edit: the one heard until now while the moment held is in it, so a drag goes on sounding in one place. */
export function stretchOf(
  { range: [start, end], time }: Pick<WaveformAudition, "range" | "time">,
  now: Heard | null
): Heard {
  if (now && time >= now[0] && time < now[1]) {
    return now;
  }
  const from = Math.max(start, time - LEAD);
  return [from, Math.min(end, from + HEARD)];
}

/** What `<audio-sound>` is to this. */
type Engine = HTMLElement & {
  pause: () => void;
  play: () => Promise<unknown>;
  playing: boolean;
  run: () => Promise<unknown>;
  time: number;
};

/**
 * Plays an edit while it is being made, as it will sound, by a sound of its
 * own beside the one edited. One made while another plays takes over where it
 * is, so a level is heard as it moves; one asked while another is being made
 * waits, and only the last of them is.
 */
export function createAudition(
  engine: Engine,
  /** The script of a track with one more edit; `null` for as it is. */
  scriptOf: (edit: WaveformEdit | null, track: string | null) => string
) {
  let stretch: Heard | null = null;
  let asked: { from: number; script: string } | null = null;
  let making = false;
  /** Where the stretch playing begins, for another to begin again. */
  let playing: number | null = null;

  const make = async () => {
    making = true;
    let made: typeof asked = null;
    while (asked && asked !== made) {
      made = asked;
      engine.setAttribute("script", made.script);
      // One at a time: a newer one would drop it, and a drag would stay silent.
      // biome-ignore lint/performance/noAwaitInLoops: see above
      const output = await engine.run();
      if (asked && output && (playing !== made.from || !engine.playing)) {
        playing = made.from;
        engine.time = 0;
        engine.play().catch(() => undefined);
      }
    }
    making = false;
  };
  return {
    play: ({ edit, range, time, track }: WaveformAudition) => {
      stretch = stretchOf({ range, time }, stretch);
      const [from, to] = stretch;
      const at = Number(from.toFixed(6));
      const length = Number((to - from).toFixed(6));
      if (length <= 0) {
        return;
      }
      asked = {
        from,
        script: `${scriptOf(edit, track)}.crop({ at: ${at}, d: ${length} })`,
      };
      if (!making) {
        make().catch(() => {
          making = false;
        });
      }
    },
    stop: () => {
      asked = null;
      playing = null;
      stretch = null;
      engine.pause();
    },
  };
}
