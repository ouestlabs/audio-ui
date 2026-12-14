import { GlyphIcon } from "@audio-ui/icons/react";
import {
  memo,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";
import {
  type ChoiceParameter,
  type Device,
  type DeviceState,
  type NumberParameter,
  numberScaleOf,
  type ParameterDescriptor,
  type ParameterValue,
  type ToggleParameter,
} from "@/engine/device";
import {
  FilterTypeSelect,
  isFilterType,
} from "@/registry/bases/audio-ui/elements/filter-type-select";
import { Knob } from "@/registry/bases/audio-ui/elements/knob";
import {
  isWaveform,
  WaveformSelect,
} from "@/registry/bases/audio-ui/elements/waveform-select";
import { useDeviceFaces } from "@/registry/bases/audio-ui/panels/device-faces";
import { useLiveValue } from "@/registry/bases/audio-ui/panels/live-values";
import type { DeviceSignal } from "@/registry/lib/devices/device-signal";
import { cn } from "@/registry/lib/utils";

type AnyDevice = Device<readonly ParameterDescriptor[]>;
type AnyState = Record<string, ParameterValue>;

/** How a control changes its device: the same functions for as long as the panel is there, so a control draws again only for its own value. */
interface Setters {
  onChange: (id: string, value: ParameterValue) => void;
  /** Once a change is done. */
  onCommit: (id: string, value: ParameterValue) => void;
}

interface ControlProps<Parameter> extends Setters {
  device: AnyDevice;
  /** A parameter that has no effect for now: its knob is drawn off. */
  disabled?: boolean;
  /** The group the control is shown in: a label that starts with its name drops it, since the group already says it. */
  group?: string;
  parameter: Parameter;
  /** What the device's state holds for it. */
  value: ParameterValue | undefined;
}

/** The setters of a device's controls, over the state and the callbacks of the panel's last render. */
function useSetters<
  const Parameters extends readonly ParameterDescriptor[],
>(panel: {
  device: Device<Parameters>;
  onValueChange: (state: DeviceState<Parameters>) => void;
  onValueCommitted?: (
    state: DeviceState<Parameters>,
    id: Parameters[number]["id"]
  ) => void;
  value: DeviceState<Parameters>;
}): Setters {
  const latest = useRef(panel);
  useLayoutEffect(() => {
    latest.current = panel;
  });
  return useMemo(() => {
    const next = (id: string, value: ParameterValue) =>
      latest.current.device.set(
        latest.current.value,
        id as Parameters[number]["id"],
        value as never
      );
    return {
      onChange: (id, value) => latest.current.onValueChange(next(id, value)),
      onCommit: (id, value) =>
        latest.current.onValueCommitted?.(next(id, value), id),
    };
  }, []);
}

/** `Low mid gain` under `Low mid` reads `Gain`. */
function withoutGroup(label: string, group?: string) {
  if (!(group && label.startsWith(`${group} `))) {
    return label;
  }
  const rest = label.slice(group.length + 1);
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

const NumberControl = memo(function NumberKnob({
  device,
  disabled,
  group,
  onChange,
  onCommit,
  parameter,
  value,
}: ControlProps<NumberParameter>) {
  const current = useLiveValue(parameter.id) ?? value;
  const Face = useDeviceFaces().Knob ?? Knob;
  const format = useCallback(
    (next: number) => device.format(parameter.id, next),
    [device, parameter.id]
  );
  const numberScale = numberScaleOf(parameter);
  const change = useCallback(
    (next: number) => onChange(parameter.id, next),
    [onChange, parameter.id]
  );
  const commit = useCallback(
    (next: number) => onCommit(parameter.id, next),
    [onCommit, parameter.id]
  );
  return (
    <div className="flex min-w-0 max-w-full flex-col items-center gap-0.5">
      <span
        aria-hidden="true"
        className="max-w-full truncate text-muted-foreground text-xs"
        title={parameter.label}
      >
        {withoutGroup(parameter.label, group)}
      </span>
      <Face
        anchor={parameter.anchor}
        aria-label={parameter.label}
        className="mb-5"
        defaultValue={parameter.default}
        disabled={disabled}
        formatValue={format}
        max={parameter.max}
        min={parameter.min}
        onValueChange={change}
        onValueCommit={commit}
        scale={numberScale}
        size="sm"
        step={parameter.step}
        value={typeof current === "number" ? current : parameter.default}
        valueLabel="always"
      />
    </div>
  );
});

/** A switch is one button that carries its own label, filled when it is on. */
const ToggleControl = memo(function ToggleButton({
  disabled,
  onChange,
  onCommit,
  parameter,
  value,
}: Omit<ControlProps<ToggleParameter>, "device">) {
  const on = (useLiveValue(parameter.id) ?? value) === true;
  const change = useCallback(
    (pressed: boolean) => {
      onChange(parameter.id, pressed);
      onCommit(parameter.id, pressed);
    },
    [onChange, onCommit, parameter.id]
  );
  return (
    <Toggle
      aria-label={parameter.label}
      // Centred in its cell, level with the knobs beside it.
      className="self-center justify-self-center aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
      disabled={disabled}
      onPressedChange={change}
      pressed={on}
      size="sm"
      variant="outline"
    >
      {parameter.label}
    </Toggle>
  );
});

/** A pick from a short list: one button per option, the picked one filled. */
/** More options than fit as buttons: they go in a list. */
const MAX_BUTTONS = 6;

const ChoiceControl = memo(function ChoiceButtons({
  disabled,
  group,
  onChange,
  onCommit,
  parameter,
  value,
}: Omit<ControlProps<ChoiceParameter>, "device">) {
  const current = useLiveValue(parameter.id) ?? value;
  const pick = useCallback(
    (option: string) => {
      onChange(parameter.id, option);
      onCommit(parameter.id, option);
    },
    [onChange, onCommit, parameter.id]
  );
  const pickFromList = useCallback(
    (option: string | null) => {
      if (option) {
        pick(option);
      }
    },
    [pick]
  );
  let control: ReactNode;
  if (parameter.options.every((option) => isWaveform(option.value))) {
    // A choice of waveforms is drawn as the waves, not named.
    control = (
      <WaveformSelect
        aria-label={parameter.label}
        className="grid w-auto grid-cols-2 gap-1"
        disabled={disabled}
        onValueChange={pick}
        options={parameter.options}
        value={typeof current === "string" ? current : parameter.default}
      />
    );
  } else if (parameter.options.every((option) => isFilterType(option.value))) {
    // A choice of filter types is drawn as the responses, not named.
    control = (
      <FilterTypeSelect
        aria-label={parameter.label}
        className="grid w-auto grid-cols-2 gap-1"
        disabled={disabled}
        onValueChange={pickFromList}
        options={parameter.options}
        value={typeof current === "string" ? current : parameter.default}
      />
    );
  } else if (parameter.options.length > MAX_BUTTONS) {
    control = (
      <Select
        disabled={disabled}
        items={[...parameter.options]}
        onValueChange={pickFromList}
        value={typeof current === "string" ? current : parameter.default}
      >
        <SelectTrigger
          aria-label={parameter.label}
          className="w-28 max-w-full"
          size="sm"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {parameter.options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    );
  } else {
    control = (
      <div
        aria-label={parameter.label}
        className={cn(
          "justify-center gap-1",
          // Four options in a column are taller than a knob: they sit two by two.
          parameter.options.length > 2 ? "grid grid-cols-2" : "flex flex-wrap"
        )}
        role="group"
      >
        {parameter.options.map((option) => (
          <ChoiceOption
            disabled={disabled}
            key={option.value}
            label={option.label}
            onPick={pick}
            pressed={current === option.value}
            value={option.value}
          />
        ))}
      </div>
    );
  }
  return (
    // As wide as its column at most: in a narrow panel a list shrinks to fit instead of running over the edge.
    <div className="flex min-w-0 max-w-full flex-col items-center gap-1.5">
      <span aria-hidden="true" className="text-muted-foreground text-xs">
        {withoutGroup(parameter.label, group)}
      </span>
      {control}
    </div>
  );
});

interface ChoiceOptionProps {
  disabled?: boolean;
  label: string;
  onPick: (value: string) => void;
  pressed: boolean;
  value: string;
}

function ChoiceOption({
  disabled,
  label,
  onPick,
  pressed,
  value,
}: ChoiceOptionProps) {
  const change = useCallback(() => onPick(value), [onPick, value]);
  return (
    <Toggle
      className="aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
      disabled={disabled}
      onPressedChange={change}
      pressed={pressed}
      size="sm"
      variant="outline"
    >
      {label}
    </Toggle>
  );
}

interface DeviceFrameProps {
  children: ReactNode;
  className?: string;
  /** The device's live sound, from `useDeviceSignal` or a host: the frame is idle (`data-idle`) while no sound goes in, so the live marks of its face give way. */
  signal?: DeviceSignal;
}

/**
 * The frame of a device: a bordered strip with a header over a body, as a
 * device sits in a chain. Its corners follow the style, like the blocks'
 * surface. Given its `signal`, it is idle (`data-idle`) while no sound goes
 * in, or for an instrument while none comes out: a face hides its live marks
 * with `group-data-idle/device:`.
 */
function DeviceFrame({ children, className, signal }: DeviceFrameProps) {
  // Idle while no sound goes in, or for an instrument while none comes out: its live marks give way, its settings stay.
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = root.current;
    if (!(element && signal)) {
      return;
    }
    const { active } = signal.input ?? signal.output;
    const sync = () =>
      element.toggleAttribute("data-idle", !active.getSnapshot());
    sync();
    return active.subscribe(sync);
  }, [signal]);
  return (
    <div
      className={cn(
        "cn-audio-device group/device flex w-full min-w-0 flex-col overflow-hidden border bg-card",
        className
      )}
      data-frame=""
      data-idle=""
      data-slot="device-frame"
      ref={root}
    >
      {children}
    </div>
  );
}

interface DeviceHeaderProps<Parameters extends readonly ParameterDescriptor[]> {
  /** The id of the toggle that turns the device on and off, drawn as the square at the start of the header. */
  activator?: Parameters[number]["id"];
  /** What sits at the end of the header: a play button, a reading, a switch. */
  children?: ReactNode;
  device: Device<Parameters>;
  onValueChange: (state: DeviceState<Parameters>) => void;
  /** Called once a change is done (a drag let go, a key, a press), with the state and the parameter's id: where a host ends an automation gesture. */
  onValueCommitted?: (
    state: DeviceState<Parameters>,
    id: Parameters[number]["id"]
  ) => void;
  value: DeviceState<Parameters>;
}

const Activator = memo(function OnSquare({
  onChange,
  onCommit,
  parameter,
  value,
}: Omit<ControlProps<ToggleParameter>, "device">) {
  const on = (useLiveValue(parameter.id) ?? value) === true;
  const change = useCallback(
    (pressed: boolean) => {
      onChange(parameter.id, pressed);
      onCommit(parameter.id, pressed);
    },
    [onChange, onCommit, parameter.id]
  );
  return (
    // A cell as tall as the buttons at the end, so the square sits the same distance from the top, the bottom and the start of the bar.
    <span className="flex size-6 shrink-0 items-center justify-center">
      <Toggle
        aria-label={parameter.label}
        className="size-4 min-h-0 min-w-0 rounded-[max(0px,calc(var(--device-radius,0.5rem)-0.5625rem))] p-0 aria-pressed:border-primary aria-pressed:bg-primary"
        onPressedChange={change}
        pressed={on}
        size="sm"
        variant="outline"
      />
    </span>
  );
});

/**
 * The title bar of a device: its on and off square, its glyph and its name, and
 * whatever the face puts at the end. The buttons at the end sit the same distance from the
 * top, the bottom and the right edge of the bar, and the square sits the same
 * distance from the top, the bottom and the left edge.
 */
function DeviceHeader<const Parameters extends readonly ParameterDescriptor[]>({
  activator,
  children,
  device,
  onValueChange,
  onValueCommitted,
  value,
}: DeviceHeaderProps<Parameters>) {
  const parameter = device.parameters.find(
    (candidate) => candidate.id === activator
  );
  const setters = useSetters({
    device,
    onValueChange,
    onValueCommitted,
    value,
  });
  return (
    <div
      className="flex items-center gap-1 border-b bg-muted/40 p-1"
      data-slot="device-header"
    >
      {parameter?.kind === "toggle" ? (
        <Activator
          {...setters}
          parameter={parameter}
          value={(value as AnyState)[parameter.id]}
        />
      ) : null}
      <span
        className={`flex min-w-0 items-center gap-1.5 font-medium text-xs ${parameter?.kind === "toggle" ? "" : "ps-1.5"}`}
      >
        {device.glyph ? (
          <GlyphIcon
            aria-hidden="true"
            className="size-4 shrink-0"
            glyph={device.glyph}
          />
        ) : null}
        {device.name}
      </span>
      {/* The buttons at the end sit 4 px from the frame's corner, so their own corner is the frame's less that and its 1 px border: concentric, whatever the style. */}
      <div className="ms-auto flex items-center gap-2 [&_button]:rounded-[max(0px,calc(var(--device-radius,0.5rem)-0.375rem))]">
        {children}
      </div>
    </div>
  );
}

interface DeviceToggleProps<Parameters extends readonly ParameterDescriptor[]> {
  device: Device<Parameters>;
  /** The id of a toggle parameter. */
  id: Parameters[number]["id"];
  onValueChange: (state: DeviceState<Parameters>) => void;
  /** Called once a change is done (a drag let go, a key, a press), with the state and the parameter's id: where a host ends an automation gesture. */
  onValueCommitted?: (
    state: DeviceState<Parameters>,
    id: Parameters[number]["id"]
  ) => void;
  value: DeviceState<Parameters>;
}

/**
 * One switch of a device on its own, for a face that places it where it wants,
 * such as a header: the same button the panel makes for it.
 */
function DeviceToggle<const Parameters extends readonly ParameterDescriptor[]>({
  device,
  id,
  onValueChange,
  onValueCommitted,
  value,
}: DeviceToggleProps<Parameters>) {
  const parameter = device.parameters.find((candidate) => candidate.id === id);
  const setters = useSetters({
    device,
    onValueChange,
    onValueCommitted,
    value,
  });
  if (parameter?.kind !== "toggle") {
    return null;
  }
  return (
    <ToggleControl
      {...setters}
      parameter={parameter}
      value={(value as AnyState)[parameter.id]}
    />
  );
}

interface DevicePanelProps<Parameters extends readonly ParameterDescriptor[]> {
  className?: string;
  device: Device<Parameters>;
  /** Parameter ids drawn off, such as a knob a switch makes useless for now. */
  disabled?: readonly Parameters[number]["id"][];
  /** Parameter ids left out, such as the ones a custom face draws itself. */
  exclude?: readonly Parameters[number]["id"][];
  /**
   * Parameters gathered by what they do, each group under its name, in this
   * order: a compressor's curve, its timing, its output. A group draws its
   * parameters in the order it lists them. What is in no group follows them.
   * @default device.groups
   */
  groups?: readonly {
    label: string;
    parameters: readonly Parameters[number]["id"][];
  }[];
  /** A name the labels start with, dropped from what is shown: `Low mid gain` under `Low mid` reads `Gain`. */
  labelPrefix?: string;
  /** Called with the whole new state: store it, and drive the engine from it. */
  onValueChange: (state: DeviceState<Parameters>) => void;
  /** Called once a change is done (a drag let go, a key, a press), with the state and the parameter's id: where a host ends an automation gesture. */
  onValueCommitted?: (
    state: DeviceState<Parameters>,
    id: Parameters[number]["id"]
  ) => void;
  /** The state of the device. The panel keeps none: it draws this. */
  value: DeviceState<Parameters>;
}

/**
 * A panel for any device: a knob per number, a toggle per switch and a row of
 * buttons per choice, from its
 * descriptors, so a device someone defines is usable the day it is defined.
 * Ranges, steps, scales and readouts come from the device, and every change
 * goes back through `device.set`, so a value is always inside its bounds.
 * Controlled: it holds no state, a host owns it. Under a `LiveValuesProvider`,
 * a control follows what moves its parameter, such as its automation.
 */
function DevicePanel<const Parameters extends readonly ParameterDescriptor[]>({
  className,
  device,
  disabled = [],
  exclude = [],
  groups,
  labelPrefix,
  onValueChange,
  onValueCommitted,
  value,
}: DevicePanelProps<Parameters>) {
  const setters = useSetters({
    device,
    onValueChange,
    onValueCommitted,
    value,
  });
  const control = (parameter: ParameterDescriptor, group?: string) => {
    const props = {
      ...setters,
      disabled: disabled.includes(parameter.id as never),
      value: (value as AnyState)[parameter.id],
    };
    if (parameter.kind === "toggle") {
      return (
        <ToggleControl {...props} key={parameter.id} parameter={parameter} />
      );
    }
    if (parameter.kind === "choice") {
      return (
        <ChoiceControl
          {...props}
          group={group}
          key={parameter.id}
          parameter={parameter}
        />
      );
    }
    return (
      <NumberControl
        {...props}
        device={device as unknown as AnyDevice}
        group={group}
        key={parameter.id}
        parameter={parameter}
      />
    );
  };
  const shown = device.parameters.filter(
    (parameter) => !exclude.includes(parameter.id as never)
  );
  const sections = (groups ?? device.groups ?? [])
    .map((group) => ({
      label: group.label,
      controls: group.parameters.flatMap((id) => {
        const parameter = shown.find((candidate) => candidate.id === id);
        return parameter ? [parameter] : [];
      }),
    }))
    // A group whose parameters the face all draws itself has nothing to name.
    .filter((section) => section.controls.length > 0);
  if (sections.length === 0) {
    return (
      <div
        aria-label={device.name}
        className={cn(
          "grid grid-cols-[repeat(auto-fit,minmax(var(--audio-grid,4.5rem),1fr))] items-start justify-items-center gap-x-2 gap-y-2",
          className
        )}
        data-slot="device-panel"
        role="group"
      >
        {shown.map((parameter) => control(parameter, labelPrefix))}
      </div>
    );
  }
  const grouped = new Set<string>(
    sections.flatMap((section) => section.controls.map(({ id }) => id))
  );
  const rest = shown.filter((parameter) => !grouped.has(parameter.id));
  return (
    <div
      aria-label={device.name}
      className={cn("flex flex-wrap items-start gap-x-5 gap-y-2", className)}
      data-slot="device-panel"
      role="group"
    >
      {sections.map((section) => (
        <div
          aria-label={section.label}
          className="flex flex-col gap-1"
          key={section.label}
          role="group"
        >
          <span
            aria-hidden="true"
            className="font-medium text-[10px] text-muted-foreground uppercase tracking-wider"
          >
            {section.label}
          </span>
          <div className="flex gap-2">
            {section.controls.map((parameter) =>
              control(parameter, section.label)
            )}
          </div>
        </div>
      ))}
      {rest.length > 0 ? (
        <div className="flex gap-2">
          {rest.map((parameter) => control(parameter))}
        </div>
      ) : null}
    </div>
  );
}

export { DeviceFrame, DeviceHeader, DevicePanel, DeviceToggle };
