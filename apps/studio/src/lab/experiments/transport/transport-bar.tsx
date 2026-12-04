import { useMemo, useSyncExternalStore } from "react";
import { ParameterField } from "@/components/audio-ui/parameter-field/react";
import { Transport as TransportView } from "@/components/audio-ui/transport/react";
import type { Meter } from "@/models/meter";
import { useParameter, useTransport } from "@/models/react";
import type { Recording } from "@/models/recording";
import type { Transport } from "@/models/transport";
import { transportOptionsOf } from "./transport-options";

/** What a bar shows with no recording: nothing records. */
const NOT_RECORDING = { passes: 0, recording: false };
const neverChanges = () => () => undefined;

/** The Transport primitive over the models: play, the loop, the punch, the position in the meter's bars, and the tempo; with a `recording`, its record button. */
export function TransportBar({
  meter,
  recording,
  transport,
}: {
  meter: Meter;
  recording?: Recording;
  transport: Transport;
}) {
  const { state } = useTransport(transport);
  const { field } = useParameter(transport.tempo);
  const records = useSyncExternalStore(
    recording?.subscribe ?? neverChanges,
    recording?.get ?? (() => NOT_RECORDING),
    recording?.get ?? (() => NOT_RECORDING)
  );
  const { options } = useMemo(
    () => transportOptionsOf(transport, meter, recording),
    [meter, recording, transport]
  );
  return (
    <TransportView
      extra="Tempo"
      {...options}
      loop={state.loop}
      punch={state.punch}
      punchable
      recordable={recording !== undefined}
      recording={records.recording}
    >
      <div className="w-44">
        <ParameterField {...field} />
      </div>
    </TransportView>
  );
}
