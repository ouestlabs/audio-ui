/** A note an instrument's engine was told: when it begins and, once let go, when that is, on the audio clock. */
export interface ToldVoice {
  end?: number;
  start: number;
}

/** The notes an engine was told and that have not ended: what its `release` lets go of and takes back. */
export interface ToldVoices<Voice extends ToldVoice> {
  add: (voice: Voice) => void;
  /** Lets go at `at` of the notes begun, those told to end later included, and silences those that begin from `at` on. */
  release: (at: number) => void;
}

/**
 * Keeps the notes an instrument's engine is told ahead of the audio clock, so
 * a stop or a jump can take them back. `letGo` is the engine's own release of
 * a note, which writes the note's `end`; `cut` takes a note not begun yet out
 * of the sound.
 */
export function createToldVoices<Voice extends ToldVoice>(
  ctx: Pick<BaseAudioContext, "currentTime">,
  {
    cut,
    letGo,
  }: {
    cut: (voice: Voice) => void;
    letGo: (voice: Voice, at: number) => void;
  }
): ToldVoices<Voice> {
  let told: Voice[] = [];
  return {
    add: (voice) => {
      told = told.filter(
        ({ end }) => end === undefined || end > ctx.currentTime
      );
      told.push(voice);
    },
    release: (at) => {
      for (const voice of told) {
        const { end, start } = voice;
        if (start < at) {
          if (end === undefined || end > at) {
            letGo(voice, at);
          }
          continue;
        }
        // Never let go, its sources would run on unheard.
        if (end === undefined) {
          letGo(voice, start);
        }
        cut(voice);
      }
      told = [];
    },
  };
}
