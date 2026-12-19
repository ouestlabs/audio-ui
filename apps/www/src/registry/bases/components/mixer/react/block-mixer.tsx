import { useEffect, useMemo } from "react";
import type { ParameterDescriptor } from "@/engine/device";
import { pageAgent } from "@/models/agent";
import { createMeter } from "@/models/meter";
import { createParameter } from "@/models/parameter";
import {
  createSequence,
  type Item,
  type SequenceSpec,
} from "@/models/sequence";
import { createLevels, type Levels } from "@/models/signal/levels";
import { createSources } from "@/models/sources";
import { createTracks, sendId } from "@/models/tracks";
import { createTransport } from "@/models/transport";
import { Mixer } from "@/registry/bases/audio-ui/panels/mixer";
import { polySynthDevice } from "@/registry/bases/devices/poly-synth/device";
import { createPolySynthEngine } from "@/registry/bases/devices/poly-synth/engine";
import { reverbDevice } from "@/registry/bases/devices/reverb/device";
import { createReverbEngine } from "@/registry/bases/devices/reverb/engine";
import { usePlaySwitch } from "@/registry/bases/hooks/devices/use-play-switch";
import { createArrangementPlayer } from "@/registry/lib/arrangement/arrangement-player";
import { demoArrangementSources } from "@/registry/lib/demo/demo-arrangement";
import { deviceFinder, playableDevice } from "@/registry/lib/devices/rack";
import { webAudio } from "@/registry/lib/web-audio";

/** Eight bars on three tracks, and a return the others send to. */
const SONG: SequenceSpec = {
  id: "song",
  kind: "clips",
  label: "Song",
  lanes: [
    { id: "drums", label: "Drums" },
    { id: "bass", label: "Bass" },
    { id: "keys", label: "Keys" },
    { id: "verb", label: "A Reverb" },
  ],
  length: 32,
  step: 0.25,
};

/** What the tracks play, round the loop. */
const CLIPS: Item[] = [
  {
    id: "beat",
    lane: "drums",
    length: 32,
    name: "Beat",
    source: "beat",
    start: 0,
  },
  {
    id: "groove",
    lane: "bass",
    length: 24,
    name: "Groove",
    source: "groove",
    start: 8,
  },
  {
    id: "chords-a",
    lane: "keys",
    length: 16,
    name: "Chords",
    source: "chords-2",
    start: 0,
  },
  {
    id: "chords-b",
    lane: "keys",
    length: 16,
    name: "Chords",
    source: "chords-2",
    start: 16,
  },
];

/** What every track's channel has: its volume and its pan. */
const PARAMETERS: readonly ParameterDescriptor[] = [
  {
    default: 0,
    id: "volume",
    label: "Volume",
    max: 6,
    min: -70,
    step: 0.1,
    unit: "dB",
  },
  {
    anchor: 0,
    default: 0,
    format: (value) => {
      if (value === 0) {
        return "C";
      }
      return value < 0 ? `${-value}L` : `${value}R`;
    },
    id: "pan",
    label: "Pan",
    max: 50,
    min: -50,
    step: 1,
  },
];

/** The devices the tracks play, the only ones the block installs: the synth and the return's reverb. */
const MIXER_DEVICES = deviceFinder([
  playableDevice(polySynthDevice, createPolySynthEngine),
  playableDevice(reverbDevice, createReverbEngine),
]);

/** The whole mix's volume, into the output: at its bottom, silence. */
const MAIN_VOLUME: ParameterDescriptor = {
  default: 0,
  id: "main-volume",
  label: "Main volume",
  max: 6,
  min: -70,
  step: 0.1,
  unit: "dB",
};

/**
 * A mixing console over the models: a channel for each track, the keys
 * played by the poly synth at the head of their chain, with its send to the
 * reverb, its pan, its fader beside its meter, and Solo and Mute;
 * the reverb's return; and the main channel. Play the loop from the bar
 * above: each meter reads its channel's own signal, measured after its
 * fader by the arrangement's player. An agent sets the faders, the pans and
 * the sends, mutes and solos, and plays the loop through the page's agent.
 */
export default function BlockMixer() {
  const { levels, main, meter, sequence, sources, tracks, transport } =
    useMemo(() => {
      const bars = createMeter({ length: SONG.length });
      const song = createSequence(SONG, { items: CLIPS, places: bars });
      const heard = createSources({
        initial: demoArrangementSources(),
        places: bars,
        sequence: song,
      });
      const made = createTracks({
        initial: [
          { id: "drums", values: { volume: -10 } },
          {
            id: "bass",
            values: { pan: -20, volume: -6, [sendId("verb")]: -14 },
          },
          {
            // The keys play their chords on the poly synth at the head of their chain.
            devices: [
              {
                device: polySynthDevice.id,
                id: "poly-synth",
                instrument: true,
                state: polySynthDevice.defaults(),
              },
            ],
            id: "keys",
            kind: "midi",
            values: { pan: 15, volume: -6, [sendId("verb")]: -6 },
          },
          {
            devices: [{ device: reverbDevice.id, id: "reverb", state: {} }],
            id: "verb",
            kind: "return",
          },
        ],
        parameters: PARAMETERS,
        sequence: song,
      });
      const looped = createTransport({ meter: bars });
      looped.loop(0, SONG.length);
      const byTrack = new Map<string | null, Levels>();
      const levelsOf = (track: string | null) => {
        let found = byTrack.get(track);
        if (!found) {
          const name =
            track === null ? "Main" : (made.trackOf(track)?.name ?? track);
          found = createLevels({
            id: `${track ?? "main"}-level`,
            label: `${name} level`,
            // The main output reads the mix's loudness too (MIX-025).
            loudness: track === null,
          });
          byTrack.set(track, found);
        }
        return found;
      };
      return {
        levels: levelsOf,
        main: createParameter(MAIN_VOLUME),
        meter: bars,
        sequence: song,
        sources: heard,
        tracks: made,
        transport: looped,
      };
    }, []);
  // Heard through the arrangement's player, each channel and the main output measured; nothing rings on once it goes.
  useEffect(() => {
    const player = createArrangementPlayer({
      automation: {
        held: () => undefined,
        points: () => [],
        subscribe: () => () => undefined,
      },
      context: () => webAudio.getContext(),
      devices: MIXER_DEVICES,
      meter,
      sequence,
      sources,
      tracks,
      transport,
      volume: main,
    });
    const stops = [null, ...tracks.get().map((track) => track.id)].map(
      (track) => player.listen(track, levels(track))
    );
    return () => {
      for (const stop of stops) {
        stop();
      }
      player.dispose();
    };
  }, [levels, main, meter, sequence, sources, tracks, transport]);
  // The play switch of the preview's bar plays the loop.
  const { playing } = usePlaySwitch();
  useEffect(() => {
    if (playing) {
      transport.play();
    } else {
      transport.stop();
    }
  }, [playing, transport]);
  useEffect(() => {
    const agent = pageAgent();
    const stops = [tracks, transport, main].map((model) =>
      agent.register(model)
    );
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [main, tracks, transport]);

  return (
    <div className="cn-audio-panel h-96 w-full min-w-0 overflow-hidden border bg-card">
      <Mixer levelsOf={levels} main={main} tracks={tracks} />
    </div>
  );
}
