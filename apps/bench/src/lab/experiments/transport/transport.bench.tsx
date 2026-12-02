import { type ReactNode, useEffect, useMemo, useRef } from "react";
import { getAgent } from "@/lab/agent/bridge";
import { Song } from "@/lab/experiments/transport/song";
import { TransportBar } from "@/lab/experiments/transport/transport-bar";
import type { BenchProps } from "@/lab/types";
import { createTransport, type Transport } from "@/models/transport";

/** The same bar as plain elements and ui-sdk's number input, made in the browser only. */
function WebViews({ transport }: { transport: Transport }) {
  const into = useRef<HTMLDivElement>(null);
  const songInto = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let remove: (() => void) | undefined;
    let gone = false;
    Promise.all([
      import("@/lab/experiments/transport/transport.web"),
      import("@/lab/experiments/transport/song.web"),
    ]).then(([{ mountTransportElements }, { mountSongElements }]) => {
      if (!(gone || !(into.current && songInto.current))) {
        const bar = mountTransportElements(into.current, transport);
        const song = mountSongElements(songInto.current, transport);
        remove = () => {
          bar.remove();
          song.remove();
        };
      }
    });
    return () => {
      gone = true;
      remove?.();
    };
  }, [transport]);
  return (
    <div className="flex h-full w-full flex-col">
      <div className="shrink-0 border-b px-3 py-2" ref={into} />
      <div className="min-h-0 flex-1" ref={songInto} />
    </div>
  );
}

/** The song in Vue, under the React bar: made in the browser only. */
function VueSong({ transport }: { transport: Transport }) {
  const into = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let remove: (() => void) | undefined;
    let gone = false;
    import("@/lab/experiments/transport/song.vue").then(({ mountSongVue }) => {
      if (!(gone || !into.current)) {
        ({ remove } = mountSongVue(into.current, transport));
      }
    });
    return () => {
      gone = true;
      remove?.();
    };
  }, [transport]);
  return <div className="h-full" ref={into} />;
}

/** The transport's bar above, the song under it, filling the bench. */
function Screen({ bar, children }: { bar: ReactNode; children: ReactNode }) {
  return (
    <div className="flex h-full w-full flex-col">
      <div className="shrink-0 border-b px-3 py-2">{bar}</div>
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}

/**
 * One transport and its bar, and the last change the app committed. The
 * agent plays, seeks, loops and sets the tempo on the transport, so it does
 * with the bar gone too.
 */
export function TransportBench({ confirm, onChange, settings }: BenchProps) {
  const transport = useMemo(() => createTransport({ confirm }), [confirm]);

  useEffect(() => {
    const stops = [
      getAgent().register(transport),
      transport.tempo.guard((_, details) => {
        onChange({ cancel: details.cancel, source: details.source });
      }),
    ];
    return () => {
      transport.stop();
      for (const stop of stops) {
        stop();
      }
    };
  }, [onChange, transport]);

  let views = (
    <Screen bar={<TransportBar transport={transport} />}>
      <Song transport={transport} />
    </Screen>
  );
  if (settings.offscreen) {
    views = (
      <p className="p-6 text-muted-foreground text-sm">
        No view: the transport is still there for the agent.
      </p>
    );
  } else if (settings.vue) {
    views = (
      <Screen bar={<TransportBar transport={transport} />}>
        <VueSong transport={transport} />
      </Screen>
    );
  } else if (settings.web) {
    views = <WebViews transport={transport} />;
  }
  return <div className="h-full w-full">{views}</div>;
}
