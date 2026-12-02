import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Transport } from "@/components/audio-ui/transport/react";
import { Waveform } from "@/components/audio-ui/waveform/react/styled";
import {
  LOOP,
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

/** Beats a minute: the sample's own tempo is not known, so the bar counts bars at a steady 120. */
const TEMPO = 120;

/** The bar in the framework the bench is set to, over a player. */
function Bar({
  framework,
  sound,
}: {
  framework: "react" | "vue" | "web";
  sound: Sound;
}) {
  const into = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (framework === "react" || !into.current) {
      return;
    }
    const mounted =
      framework === "vue"
        ? mountTransportVue(into.current, sound.player, TEMPO)
        : mountTransportElement(into.current, sound.player, TEMPO);
    return mounted.remove;
  }, [framework, sound]);
  return framework === "react" ? (
    <Transport
      aria-label="Transport"
      defaultLoop={LOOP}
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
  sound,
}: {
  audio: Audio;
  framework: "react" | "vue" | "web";
  sound: Sound;
}) {
  const { player } = sound;
  const into = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (framework === "react" || !into.current) {
      return;
    }
    const mount = framework === "vue" ? mountPictureVue : mountPictureElement;
    return mount(into.current, audio, player).remove;
  }, [audio, framework, player]);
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
    <div className="h-full [&>[data-slot=waveform]]:h-full">
      <Waveform
        aria-label="Song"
        channels={audio.channels}
        className="h-full rounded-none"
        duration={audio.duration}
        onValueChange={seek}
        source={source}
        variant="playhead"
      />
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
  const picture = useRef<HTMLDivElement>(null);
  const [sound, setSound] = useState<Sound | null>(null);
  const [audio, setAudio] = useState<Audio | null>(null);
  useEffect(() => {
    const into = picture.current;
    if (!into) {
      return;
    }
    let gone = false;
    let made: Sound | undefined;
    const load = async () => {
      const next = await createSound(into);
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
  }, []);
  let framework: "react" | "vue" | "web" = "react";
  if (settings.vue) {
    framework = "vue";
  } else if (settings.web) {
    framework = "web";
  }
  return (
    <div className="flex h-full w-full flex-col">
      <div className="sticky top-0 z-10 shrink-0 border-b bg-background px-3 py-2">
        {sound ? <Bar framework={framework} sound={sound} /> : null}
      </div>
      <div className="relative min-h-0 flex-1" ref={picture}>
        {sound && audio ? (
          <Picture audio={audio} framework={framework} sound={sound} />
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
