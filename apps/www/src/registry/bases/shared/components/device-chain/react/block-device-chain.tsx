import { useCallback, useEffect, useMemo } from "react";
import { IconPlaceholder } from "@/components/icon-placeholder";
import { Button } from "@/components/ui/button";
import { pageAgent } from "@/models/agent";
import { createDeviceChains } from "@/models/chain";
import { RACK_DEVICE, type TrackDevice } from "@/models/chain/rack";
import { createMeter } from "@/models/meter";
import { createSequence, type SequenceSpec } from "@/models/sequence";
import { createSources } from "@/models/sources";
import { createTracks } from "@/models/tracks";
import { createTransport } from "@/models/transport";
import { TrackChain } from "@/registry/bases/shared/audio-ui/panels/track-chain";
import { usePlaySwitch } from "@/registry/bases/shared/hooks/devices/use-play-switch";
import { createArrangementPlayer } from "@/registry/lib/arrangement/arrangement-player";
import { demoArrangementSources } from "@/registry/lib/demo/demo-arrangement";
import {
  describeDevice,
  libraryDevice,
} from "@/registry/lib/devices/device-library";
import { webAudio } from "@/registry/lib/web-audio";

/** Six bars of one track, the groove it loops. */
const SONG: SequenceSpec = {
  id: "song",
  kind: "clips",
  label: "Song",
  lanes: [{ id: "loop", label: "Loop" }],
  length: 24,
  step: 0.25,
};

/** The devices the loop starts through: an equalizer, a compressor, a delay. */
const START: TrackDevice[] = [
  "audioui.equalizer",
  "audioui.compressor",
  "audioui.delay",
].flatMap((device) => {
  const entry = libraryDevice(device);
  return entry
    ? [
        {
          device,
          id: `${device.split(".").at(-1)}-1`,
          state: entry.device.defaults(),
        },
      ]
    : [];
});

/**
 * A track's devices in a row, over the models. Drag a device by its header
 * to move it, or press Left or Right on its grip; fold it, switch it off or
 * remove it, add a rack, or drag a device from the library onto it. Play the
 * loop from the bar above: it goes through the devices in the order they are
 * drawn, each its own panel, heard through the arrangement's player. An agent
 * adds, moves, sets and removes the devices through the page's agent.
 */
export default function BlockDeviceChain() {
  const { chains, meter, sequence, sources, tracks, transport } =
    useMemo(() => {
      const bars = createMeter({ length: SONG.length });
      const song = createSequence(SONG, {
        items: [
          {
            id: "groove",
            lane: "loop",
            length: SONG.length,
            name: "Groove",
            source: "groove",
            start: 0,
          },
        ],
        places: bars,
      });
      const made = createTracks({
        initial: [{ devices: START, id: "loop" }],
        sequence: song,
      });
      const looped = createTransport({ meter: bars });
      looped.loop(0, SONG.length);
      return {
        chains: createDeviceChains({ describe: describeDevice, tracks: made }),
        meter: bars,
        sequence: song,
        sources: createSources({
          initial: demoArrangementSources().filter(
            (source) => source.id === "groove"
          ),
          places: bars,
          sequence: song,
        }),
        tracks: made,
        transport: looped,
      };
    }, []);
  // Heard through the arrangement's player; nothing rings on once it goes.
  useEffect(() => {
    const player = createArrangementPlayer({
      automation: {
        held: () => undefined,
        points: () => [],
        subscribe: () => () => undefined,
      },
      context: () => webAudio.getContext(),
      meter,
      sequence,
      sources,
      tracks,
      transport,
    });
    return () => player.dispose();
  }, [meter, sequence, sources, tracks, transport]);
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
    const stops = [chains, transport].map((model) => agent.register(model));
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [chains, transport]);
  const addRack = useCallback(
    () => chains.add("loop", RACK_DEVICE, undefined, { source: "pointer" }),
    [chains]
  );

  return (
    <div className="cn-audio-panel w-full min-w-0 overflow-hidden border bg-card">
      <div className="h-96 bg-muted/30">
        <TrackChain
          chains={chains}
          end={
            <Button
              className="self-center"
              onClick={addRack}
              size="sm"
              variant="outline"
            >
              <IconPlaceholder
                aria-hidden="true"
                className="size-4"
                hugeicons="PlusSignIcon"
                lucide="PlusIcon"
                phosphor="PlusIcon"
                remixicon="RiAddLine"
                tabler="IconPlus"
              />
              Rack
            </Button>
          }
          track="loop"
        />
      </div>
    </div>
  );
}
