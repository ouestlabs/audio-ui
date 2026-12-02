import { useEffect, useRef, useState } from "react";
import { Transport } from "@/components/audio-ui/transport/react";
import {
  LOOP,
  mountTransportElement,
  mountTransportVue,
} from "@/lab/experiments/transport/transport.mount";
import {
  createSound,
  type Sound,
} from "@/lab/experiments/transport/transport.sound";
import type { BenchProps } from "@/lab/types";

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

/**
 * A transport bar over a real sound: audio.js's engine plays one of its
 * samples and draws its waveform, and the bar plays, pauses, loops and seeks
 * it, in bars and in time. The bar knows no framework and no engine: it reads
 * a player.
 */
export function TransportBench({ settings }: BenchProps) {
  const picture = useRef<HTMLDivElement>(null);
  const [sound, setSound] = useState<Sound | null>(null);
  useEffect(() => {
    const into = picture.current;
    if (!into) {
      return;
    }
    let gone = false;
    let made: Sound | undefined;
    createSound(into).then((next) => {
      if (gone) {
        next.remove();
        return;
      }
      made = next;
      setSound(next);
    });
    return () => {
      gone = true;
      made?.remove();
      setSound(null);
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
      <div className="shrink-0 border-b px-3 py-2">
        {sound ? <Bar framework={framework} sound={sound} /> : null}
      </div>
      <div className="relative min-h-0 flex-1" ref={picture}>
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
