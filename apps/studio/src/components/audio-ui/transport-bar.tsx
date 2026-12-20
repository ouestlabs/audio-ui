import {
  type ReactNode,
  useCallback,
  useMemo,
  useSyncExternalStore,
} from "react";
import {
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { transportOptionsOf } from "@/lib/models/arrangement/transport-options";
import type { Meter } from "@/lib/models/meter";
import type { Parameter } from "@/lib/models/parameter";
import { useParameter, useTransport } from "@/lib/models/react";
import {
  type Recording,
  type RecordingState,
  waitsToBegin,
} from "@/lib/models/recording";
import type { Transport } from "@/lib/models/transport";
import type { TransportShortcuts } from "@/components/audio-ui/transport/core";
import { ParameterField } from "@/components/audio-ui/parameter-field";
import { Transport as TransportView } from "@/components/audio-ui/transport";

/** What a bar shows with no recording: nothing records. */
const NOT_RECORDING: RecordingState = {
  offset: 0,
  passes: 0,
  phase: "idle",
  recording: false,
};
const neverChanges = () => () => undefined;
const notRecording = () => NOT_RECORDING;

/** How long a count-in may be, in bars. */
const COUNT_BARS = [1, 2, 4] as const;

/** The count-in's length in the ⋯ menu: one picked switches it on (REC-005). */
function CountInBars({
  bars,
  transport,
}: {
  bars: number;
  transport: Transport;
}) {
  const pick = useCallback(
    (value: string) => transport.countIn(Number(value), { source: "pointer" }),
    [transport]
  );
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>Count-in</DropdownMenuLabel>
      <DropdownMenuRadioGroup onValueChange={pick} value={String(bars)}>
        {COUNT_BARS.map((each) => (
          <DropdownMenuRadioItem key={each} value={String(each)}>
            {each === 1 ? "1 bar" : `${each} bars`}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenuGroup>
  );
}

/** A parameter's field in the bar. */
function Field({ parameter }: { parameter: Parameter }) {
  const { field } = useParameter(parameter);
  return (
    <div className="w-44">
      <ParameterField {...field} />
    </div>
  );
}

/**
 * The transport bar over the models: play, the loop, the position in the
 * meter's bars, and the tempo; with a `recording`, its record button; with
 * `metronomable`, the metronome switch; with `countable`, the count-in
 * switch and its length in bars in the ⋯ menu; with `punchable`, the punch;
 * with `automatable`, the automation arm; with a `volume`, its field beside
 * the tempo; with a `menu`, the app's own items at the end of its ⋯ menu.
 */
export function TransportBar({
  automatable = false,
  className,
  countable = false,
  menu,
  meter,
  metronomable = false,
  punchable = false,
  recording,
  seekable,
  shortcuts,
  transport,
  volume,
}: {
  automatable?: boolean;
  className?: string;
  countable?: boolean;
  /** Items of the app's own at the end of the ⋯ menu, in a `DropdownMenuGroup`: settings the bar has no room for. */
  menu?: ReactNode;
  meter: Meter;
  metronomable?: boolean;
  punchable?: boolean;
  recording?: Pick<Recording, "get" | "record" | "stop" | "subscribe">;
  /** Shows the seek between the position and the time. @default true */
  seekable?: boolean;
  /** The keys the app answers for the switches, said in their hints. */
  shortcuts?: TransportShortcuts;
  transport: Transport;
  /** The main volume: a field beside the tempo. */
  volume?: Parameter;
}) {
  const { state } = useTransport(transport);
  const records = useSyncExternalStore(
    recording?.subscribe ?? neverChanges,
    recording?.get ?? notRecording,
    recording?.get ?? notRecording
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
      className={className}
      countable={countable}
      countIn={state.countIn.on}
      loop={state.loop}
      menu={
        countable ? (
          <>
            <CountInBars bars={state.countIn.bars} transport={transport} />
            {menu ? (
              <>
                <DropdownMenuSeparator />
                {menu}
              </>
            ) : null}
          </>
        ) : (
          menu
        )
      }
      metronomable={metronomable}
      metronome={state.metronome}
      punch={state.punch}
      punchable={punchable}
      recordable={recording !== undefined}
      recording={records.recording}
      recordWaiting={waitsToBegin(records.phase)}
      seekable={seekable}
      shortcuts={shortcuts}
    >
      <div className="flex items-center gap-3 @max-sm/transport:flex-col">
        <Field parameter={transport.tempo} />
        {volume ? <Field parameter={volume} /> : null}
      </div>
    </TransportView>
  );
}
