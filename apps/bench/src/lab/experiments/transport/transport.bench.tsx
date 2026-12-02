import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { TransportLoop } from "@/components/audio-ui/transport/core";
import { Transport } from "@/components/audio-ui/transport/react";
import {
  Waveform,
  WaveformRegion,
  WaveformRegionHandle,
} from "@/components/audio-ui/waveform/react/styled";
import {
  beatsOf,
  createLoopStore,
  type LoopStore,
  secondsOf,
  TEMPO,
} from "@/lab/experiments/transport/transport.loop";
import {
  mountTransportElement,
  mountTransportVue,
} from "@/lab/experiments/transport/transport.mount";
import {
  mountPictureElement,
  mountPictureVue,
} from "@/lab/experiments/transport/transport.picture";
import {
  type Audio,
  createSound,
  type Sound,
} from "@/lab/experiments/transport/transport.sound";
import type { BenchProps } from "@/lab/types";
import { positionOf } from "@/models/player";

/** The bar in the framework the bench is set to, over a player. */
function Bar({
  framework,
  loop,
  sound,
}: {
  framework: "react" | "vue" | "web";
  loop: LoopStore;
  sound: Sound;
}) {
  const held = useSyncExternalStore(loop.subscribe, loop.get, loop.get);
  const change = useCallback(
    (next: TransportLoop | null) => {
      if (next) {
        loop.set(next);
      }
    },
    [loop]
  );
  const into = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (framework === "react" || !into.current) {
      return;
    }
    const mounted =
      framework === "vue"
        ? mountTransportVue(into.current, sound.player, loop)
        : mountTransportElement(into.current, sound.player, loop);
    return mounted.remove;
  }, [framework, loop, sound]);
  return framework === "react" ? (
    <Transport
      aria-label="Transport"
      loop={held}
      onLoopChange={change}
      player={sound.player}
      tempo={TEMPO}
    />
  ) : (
    <div ref={into} />
  );
}

/** The shape of the sound, as its samples draw it, with the playhead the player moves and a press that seeks: in the framework the bench is set to. */
function Picture({
  audio,
  framework,
  loop,
  sound,
}: {
  audio: Audio;
  framework: "react" | "vue" | "web";
  loop: LoopStore;
  sound: Sound;
}) {
  const { player } = sound;
  const held = useSyncExternalStore(loop.subscribe, loop.get, loop.get);
  const move = useCallback(
    (value: readonly [number, number]) => {
      loop.set({
        ...loop.get(),
        end: beatsOf(value[1]),
        start: beatsOf(value[0]),
      });
    },
    [loop]
  );
  const into = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (framework === "react" || !into.current) {
      return;
    }
    const mount = framework === "vue" ? mountPictureVue : mountPictureElement;
    return mount(into.current, audio, player, loop).remove;
  }, [audio, framework, loop, player]);
  const source = useMemo(() => positionOf(player), [player]);
  const seek = useCallback(
    (value: number) => {
      player.time = value;
    },
    [player]
  );
  if (framework !== "react") {
    return <div className="h-full" ref={into} />;
  }
  return (
    <div className="h-full [&>[data-slot=waveform]]:h-full [&>[data-slot=waveform]]:grid-rows-[minmax(0,1fr)_auto_auto]">
      <Waveform
        aria-label="Song"
        channels={audio.channels}
        className="h-auto min-h-0 rounded-none"
        cues={audio.cues}
        duration={audio.duration}
        grid
        levelRuler
        onValueChange={seek}
        pauses={audio.pauses}
        ruler
        selectable
        source={source}
        tracks={audio.tracks}
        variant="playhead"
        zoomable
      >
        {held.on ? (
          <WaveformRegion
            onValueChange={move}
            region="loop"
            value={[secondsOf(held.start), secondsOf(held.end)]}
          >
            <WaveformRegionHandle aria-label="Loop start" edge="start" />
            <WaveformRegionHandle aria-label="Loop end" edge="end" />
          </WaveformRegion>
        ) : null}
      </Waveform>
    </div>
  );
}

/**
 * A transport bar over a real sound: audio.js's engine plays one of its
 * samples and draws its waveform, and the bar plays, pauses, loops and seeks
 * it, in bars and in time. The bar knows no framework and no engine: it reads
 * a player.
 */
export function TransportBench({ settings }: BenchProps) {
  const loop = useMemo(() => createLoopStore(), []);
  const picture = useRef<HTMLDivElement>(null);
  const [sound, setSound] = useState<Sound | null>(null);
  const [audio, setAudio] = useState<Audio | null>(null);
  const several = Boolean(settings.tracks);
  useEffect(() => {
    const into = picture.current;
    if (!into) {
      return;
    }
    let gone = false;
    let made: Sound | undefined;
    const load = async () => {
      const next = await createSound(into, several);
      if (gone) {
        next.remove();
        return;
      }
      made = next;
      setSound(next);
      const samples = await next.ready;
      if (!gone) {
        setAudio(samples);
      }
    };
    load().catch(() => undefined);
    return () => {
      gone = true;
      made?.remove();
      setSound(null);
      setAudio(null);
    };
  }, [several]);
  let framework: "react" | "vue" | "web" = "react";
  if (settings.vue) {
    framework = "vue";
  } else if (settings.web) {
    framework = "web";
  }
  return (
    <div className="flex h-full w-full flex-col">
      <div className="sticky top-0 z-10 shrink-0 border-b bg-background px-3 py-2">
        {sound ? <Bar framework={framework} loop={loop} sound={sound} /> : null}
      </div>
      <div className="relative min-h-0 flex-1" ref={picture}>
        {sound && audio ? (
          <Picture
            audio={audio}
            framework={framework}
            loop={loop}
            sound={sound}
          />
        ) : null}
        {sound?.source === "silent" ? (
          <p className="p-6 text-muted-foreground text-sm">
            A silent player stands in: run <code>bun run audiojs:build</code>{" "}
            for audio.js's engine and a sound to play.
          </p>
        ) : null}
      </div>
    </div>
  );
}
