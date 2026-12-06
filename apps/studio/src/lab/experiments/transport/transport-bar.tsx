import { useMemo, useSyncExternalStore } from "react";
import { ParameterField } from "@/components/audio-ui/parameter-field/react";
import type { TransportShortcuts } from "@/components/audio-ui/transport/core";
import { Transport as TransportView } from "@/components/audio-ui/transport/react";
import type { Meter } from "@/models/meter";
import type { Parameter } from "@/models/parameter";
import { useParameter, useTransport } from "@/models/react";
import {
  type Recording,
  type RecordingState,
  waitsToBegin,
} from "@/models/recording";
import type { Transport } from "@/models/transport";
import { transportOptionsOf } from "./transport-options";

/** What a bar shows with no recording: nothing records. */
const NOT_RECORDING: RecordingState = {
  offset: 0,
  passes: 0,
  phase: "idle",
  recording: false,
};
const neverChanges = () => () => undefined;

/** A parameter's field in the bar. */
function Field({ parameter }: { parameter: Parameter }) {
  const { field } = useParameter(parameter);
  return (
    <div className="w-44">
      <ParameterField {...field} />
    </div>
  );
}

/** The Transport primitive over the models: play, the loop, the position in the meter's bars, and the tempo; with a `recording`, its record button; with `metronomable`, the metronome switch; with `countable`, the count-in switch; with `punchable`, the punch; with `automatable`, the automation arm; with a `volume`, its field beside the tempo. The same in Vue (`transport-bar.vue`) and on the web (`transport-bar.web`). */
export function TransportBar({
  automatable = false,
  countable = false,
  meter,
  metronomable = false,
  punchable = false,
  recording,
  shortcuts,
  transport,
  volume,
}: {
  automatable?: boolean;
  countable?: boolean;
  meter: Meter;
  metronomable?: boolean;
  punchable?: boolean;
  recording?: Pick<Recording, "get" | "record" | "stop" | "subscribe">;
  /** The keys the app answers for the switches, said in their hints. */
  shortcuts?: TransportShortcuts;
  transport: Transport;
  /** The main volume: a field beside the tempo. */
  volume?: Parameter;
}) {
  const { state } = useTransport(transport);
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
      extra={volume ? "Tempo and volume" : "Tempo"}
      {...options}
      automatable={automatable}
      automationArm={state.automationArm}
      countable={countable}
      countIn={state.countIn.on}
      loop={state.loop}
      metronomable={metronomable}
      metronome={state.metronome}
      punch={state.punch}
      punchable={punchable}
      recordable={recording !== undefined}
      recording={records.recording}
      recordWaiting={waitsToBegin(records.phase)}
      shortcuts={shortcuts}
    >
      <div className="flex items-center gap-3 @max-sm/transport:flex-col">
        <Field parameter={transport.tempo} />
        {volume ? <Field parameter={volume} /> : null}
      </div>
    </TransportView>
  );
}
