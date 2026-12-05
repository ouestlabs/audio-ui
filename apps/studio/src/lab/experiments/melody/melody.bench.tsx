import { useCallback, useEffect, useMemo, useRef } from "react";
import {
  PianoRoll,
  PianoRollGrid,
  PianoRollKeys,
  PianoRollLanes,
  PianoRollStrip,
  PianoRollVelocity,
  PianoRollVelocityScale,
  PianoRollViewport,
} from "@/components/audio-ui/piano-roll/react";
import { Timeline } from "@/components/audio-ui/timeline/react";
import { getAgent } from "@/lab/agent/bridge";
import { MELODY, PHRASE } from "@/lab/experiments/melody/melody.model";
import { Mounted } from "@/lab/experiments/mounted";
import type { BenchProps } from "@/lab/types";
import { createTimeAxis } from "@/models/axis";
import { createPitchAxis } from "@/models/plane";
import { usePitchAxis, useSequence, useTimeAxis } from "@/models/react";
import { createSequence, type Sequence } from "@/models/sequence";

/** A bar is four beats: the grid is firmer there. */
const BEATS_PER_BAR = 4;

/** The width of the roll's keys, in px: what the lanes start after. */
const KEYS_WIDTH = 56;

/** The melody in a piano roll, inside the timeline of its length and grid. */
function Views({ sequence }: { sequence: Sequence }) {
  const { pianoRoll, timeline } = useSequence(sequence);
  const axis = useMemo(
    () => createTimeAxis({ duration: MELODY.length, header: KEYS_WIDTH }),
    []
  );
  const zoom = useTimeAxis(axis);
  const pitches = useMemo(
    () =>
      createPitchAxis({
        max: MELODY.range?.max ?? 96,
        min: MELODY.range?.min ?? 36,
      }),
    []
  );
  const rows = usePitchAxis(
    pitches,
    PHRASE.map((note) => Number(note.lane))
  );
  const { frame: across } = zoom;
  const { scroller } = rows;
  // The frame is the room the time axis spreads across; the roll's viewport scrolls the rows, so the velocity lane stays under them.
  const frame = useCallback(
    (element: HTMLDivElement | null) => {
      across.current = element;
    },
    [across]
  );
  const viewport = useCallback(
    (element: HTMLDivElement | null) => {
      scroller.current = element;
    },
    [scroller]
  );
  return (
    <div
      className="h-full w-full overflow-hidden"
      data-agent-hidden
      ref={frame}
    >
      <Timeline
        className="h-full"
        {...timeline}
        {...zoom.timeline}
        snapStep={axis.snapStep(MELODY.step)}
      >
        <PianoRoll {...pianoRoll} className="h-full rounded-none border-0">
          <PianoRollViewport ref={viewport}>
            <PianoRollStrip className="flex-1" lead={<PianoRollKeys />}>
              <PianoRollGrid
                accentStep={BEATS_PER_BAR}
                aria-label="Notes"
                gridStep={zoom.state.grid}
              />
            </PianoRollStrip>
            <PianoRollLanes>
              <PianoRollStrip
                className="border-t"
                lead={<PianoRollVelocityScale />}
              >
                <PianoRollVelocity
                  accentStep={BEATS_PER_BAR}
                  gridStep={zoom.state.grid}
                />
              </PianoRollStrip>
            </PianoRollLanes>
          </PianoRollViewport>
        </PianoRoll>
      </Timeline>
    </div>
  );
}

/** The melody as `audio-ui-piano-roll`, made in the browser only. */
function WebViews({ sequence }: { sequence: Sequence }) {
  const into = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let remove: (() => void) | undefined;
    let gone = false;
    import("@/lab/experiments/melody/melody.web").then(
      ({ mountMelodyElements }) => {
        if (!(gone || !into.current)) {
          ({ remove } = mountMelodyElements(into.current, sequence));
        }
      }
    );
    return () => {
      gone = true;
      remove?.();
    };
  }, [sequence]);
  return <div className="h-full" ref={into} />;
}

/**
 * A note sequence in a piano roll, and how many notes it holds. The agent
 * writes, moves and selects notes by name and in bars, the same Sequence a
 * step grid edits, with the roll gone too.
 */
export function MelodyBench({ confirm, onChange, settings }: BenchProps) {
  const sequence = useMemo(
    () => createSequence(MELODY, { confirm, items: PHRASE }),
    [confirm]
  );

  useEffect(() => {
    const stops = [
      getAgent().register(sequence),
      sequence.guard((_, details) => {
        onChange({ cancel: details.cancel, source: details.source });
      }),
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [onChange, sequence]);

  const mountVue = useCallback(
    async (into: Element) => {
      const { mountMelodyVue } = await import(
        "@/lab/experiments/melody/melody.vue"
      );
      return mountMelodyVue(into, sequence);
    },
    [sequence]
  );

  let views = <Views sequence={sequence} />;
  if (settings.offscreen) {
    views = (
      <p className="p-6 text-muted-foreground text-sm">
        No view: the melody is still there for the agent.
      </p>
    );
  } else if (settings.vue) {
    views = <Mounted className="h-full [&>div]:h-full" mount={mountVue} />;
  } else if (settings.web) {
    views = <WebViews sequence={sequence} />;
  }
  return <div className="h-full w-full">{views}</div>;
}
