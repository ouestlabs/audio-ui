import { PauseIcon, PlayIcon } from "@audio-ui/icons/react";
import { useCallback, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { pageAgent } from "@/models/agent";
import { useSequence, useTransport } from "@/models/react";
import { Sequencer } from "@/registry/bases/audio-ui/elements/sequencer";
import { createKit, playheadOf } from "@/registry/lib/drums/drum-machine";
import {
  createKitSound,
  followRows,
  playPattern,
} from "@/registry/lib/drums/drum-machine-sound";
import { webAudio } from "@/registry/lib/web-audio";

/**
 * A drum pattern over the models: a row of sixteen steps per pad of the drum
 * machine's kit, each step fainter the softer it plays, held by a sequence
 * and played in a loop by a transport. Press a step, or drag across several;
 * the step playing is marked. An agent edits the pattern and plays it through
 * the page's agent.
 */
export default function SequencerDemo() {
  const kit = useMemo(() => createKit(), []);
  const { pattern, swing, transport } = kit;
  const sound = useMemo(
    () => createKitSound(kit.rack(), { context: () => webAudio.getContext() }),
    [kit]
  );
  useEffect(() => () => sound.dispose(), [sound]);
  useEffect(() => followRows(sound, kit), [kit, sound]);
  useEffect(
    () => playPattern(sound, { pattern, swing, transport }),
    [pattern, sound, swing, transport]
  );
  useEffect(() => {
    const agent = pageAgent();
    const stops = [pattern, transport].map((model) => agent.register(model));
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [pattern, transport]);
  const { sequencer } = useSequence(pattern);
  const playhead = useMemo(() => playheadOf(transport), [transport]);
  const { state, togglePlay } = useTransport(transport);
  const play = useCallback(
    () => togglePlay(undefined, { source: "mouse" }),
    [togglePlay]
  );
  const clear = useCallback(
    () => pattern.set([], { source: "mouse" }),
    [pattern]
  );

  return (
    <div className="flex w-full flex-col gap-3">
      <Sequencer
        {...sequencer}
        aria-label="Drum pattern"
        beatEvery={4}
        shadeByVelocity
        source={playhead}
      />
      <div className="flex items-center justify-between gap-2">
        <Button
          aria-label={state.playing ? "Stop" : "Play"}
          onClick={play}
          size="icon-sm"
          variant="outline"
        >
          {state.playing ? <PauseIcon /> : <PlayIcon />}
        </Button>
        <Button
          data-agent-confirm="Clears every step of the pattern"
          onClick={clear}
          size="sm"
          variant="ghost"
        >
          Clear
        </Button>
      </div>
    </div>
  );
}
