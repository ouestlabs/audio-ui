import { useEffect, useRef } from "react";
import { ParameterField } from "@/components/audio-ui/parameter-field/react";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { useParameter, useTransport } from "@/models/react";
import { type Transport, watchPosition } from "@/models/transport";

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
export function TransportBar({ transport }: { transport: Transport }) {
  const { state, toggleLoop, togglePlay, togglePunchIn, togglePunchOut } =
    useTransport(transport);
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
      <Toggle
        data-agent-hidden
        onPressedChange={togglePunchIn}
        pressed={state.punch.in}
        size="sm"
        variant="outline"
      >
        Punch In
      </Toggle>
      <Toggle
        data-agent-hidden
        onPressedChange={togglePunchOut}
        pressed={state.punch.out}
        size="sm"
        variant="outline"
      >
        Punch Out
      </Toggle>
      <Position transport={transport} />
      <div className="w-44" data-agent-hidden>
        <ParameterField {...field} />
      </div>
    </div>
  );
}
