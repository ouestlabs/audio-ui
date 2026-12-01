import { useEffect, useMemo, useRef, useState } from "react";
import { getAgent } from "@/lab/agent/bridge";
import { Result } from "@/lab/experiments/result";
import { TransportBar } from "@/lab/experiments/transport/transport-bar";
import type { BenchProps } from "@/lab/types";
import { createTransport, type Transport } from "@/models/transport";

/** The same bar as plain elements and ui-sdk's number input, made in the browser only. */
function WebViews({ transport }: { transport: Transport }) {
  const into = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let remove: (() => void) | undefined;
    let gone = false;
    import("@/lab/experiments/transport/transport.web").then(
      ({ mountTransportElements }) => {
        if (!(gone || !into.current)) {
          ({ remove } = mountTransportElements(into.current, transport));
        }
      }
    );
    return () => {
      gone = true;
      remove?.();
    };
  }, [transport]);
  return <div ref={into} />;
}

/**
 * One transport and its bar, and the last change the app committed. The
 * agent plays, seeks, loops and sets the tempo on the transport, so it does
 * with the bar gone too.
 */
export function TransportBench({ confirm, onChange, settings }: BenchProps) {
  const transport = useMemo(() => createTransport({ confirm }), [confirm]);
  const [told, setTold] = useState("Nothing yet");

  useEffect(() => {
    const stops = [
      getAgent().register(transport),
      transport.tempo.guard((_, details) => {
        onChange({ cancel: details.cancel, source: details.source });
      }),
      transport.subscribe((change) => {
        if (change.type === "commit") {
          setTold(`${change.reason}, by ${change.source}`);
        }
      }),
    ];
    return () => {
      transport.stop();
      for (const stop of stops) {
        stop();
      }
    };
  }, [onChange, transport]);

  let views = <TransportBar transport={transport} />;
  if (settings.offscreen) {
    views = (
      <p className="text-muted-foreground text-sm">
        No view: the transport is still there for the agent.
      </p>
    );
  } else if (settings.web) {
    views = <WebViews transport={transport} />;
  }
  return (
    <div className="flex flex-col items-center gap-10">
      {views}
      <Result label="Last change" value={told} />
    </div>
  );
}
