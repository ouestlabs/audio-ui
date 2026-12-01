import { useEffect, useMemo, useRef, useState } from "react";
import { ParameterField } from "@/components/audio-ui/parameter-field";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { getAgent } from "@/lab/agent/bridge";
import { Result } from "@/lab/experiments/result";
import type { BenchProps } from "@/lab/types";
import { useParameter, useTransport } from "@/models/react";
import {
  createTransport,
  type Transport,
  watchPosition,
} from "@/models/transport";

/** The position, written by `watchPosition` into one text node, never React state. */
function Position({ transport }: { transport: Transport }) {
  const output = useRef<HTMLOutputElement>(null);
  useEffect(
    () =>
      watchPosition(transport, (text) => {
        if (output.current) {
          output.current.value = text;
        }
      }),
    [transport]
  );
  return (
    <output
      aria-label="Position"
      className="w-16 font-mono text-sm tabular-nums"
      ref={output}
    />
  );
}

/** A transport bar: play, loop, the position and the tempo. */
function Views({ transport }: { transport: Transport }) {
  const { state, toggleLoop, togglePlay } = useTransport(transport);
  const { field } = useParameter(transport.tempo);
  return (
    <div className="flex items-center gap-3">
      <Button data-agent-hidden onClick={togglePlay} size="sm">
        {state.playing ? "Stop" : "Play"}
      </Button>
      <Toggle
        data-agent-hidden
        onPressedChange={toggleLoop}
        pressed={state.loop.on}
        size="sm"
        variant="outline"
      >
        Loop
      </Toggle>
      <Position transport={transport} />
      <div className="w-36" data-agent-hidden>
        <ParameterField {...field} />
      </div>
    </div>
  );
}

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

  let views = <Views transport={transport} />;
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
