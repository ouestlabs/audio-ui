import { useMemo } from "react";
import { ParameterField } from "@/components/audio-ui/parameter-field/react";
import { Transport as TransportView } from "@/components/audio-ui/transport/react";
import type { Meter } from "@/models/meter";
import { useParameter, useTransport } from "@/models/react";
import type { Transport } from "@/models/transport";
import { transportOptionsOf } from "./transport-options";

/** The Transport primitive over the models: play, the loop, the punch, the position in the meter's bars, and the tempo. */
export function TransportBar({
  length,
  meter,
  transport,
}: {
  length: number;
  meter: Meter;
  transport: Transport;
}) {
  const { state } = useTransport(transport);
  const { field } = useParameter(transport.tempo);
  const { options } = useMemo(
    () => transportOptionsOf(transport, meter, length),
    [length, meter, transport]
  );
  return (
    <TransportView
      extra="Tempo"
      {...options}
      loop={state.loop}
      punch={state.punch}
      punchable
    >
      <div className="w-44">
        <ParameterField {...field} />
      </div>
    </TransportView>
  );
}
