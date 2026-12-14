import { useTheme } from "next-themes";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useState,
  useSyncExternalStore,
} from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ComputerKeys } from "@/lib/daw/computer-keys";
import {
  canPickOutput,
  keepSettings,
  LATENCIES,
  type Latency,
  playOn,
  readSettings,
} from "@/lib/daw/settings";
import { keysOf, SHORTCUT_GROUPS } from "@/lib/daw/shortcuts";
import type { MidiInput } from "@/lib/engine/midi";
import type { Parameter } from "@/lib/models/parameter";
import type { EngineStatus } from "./engine-line";

/** A section of the settings, as their tabs name it. */
export type SettingsSection = "audio" | "general" | "midi" | "shortcuts";

const SECTIONS: readonly { label: string; value: SettingsSection }[] = [
  { label: "General", value: "general" },
  { label: "Audio", value: "audio" },
  { label: "MIDI", value: "midi" },
  { label: "Shortcuts", value: "shortcuts" },
];

const THEMES = [
  { label: "Light", value: "light" },
  { label: "Dark", value: "dark" },
  { label: "System", value: "system" },
];

/** What a pick of the system's own device is called. */
const SYSTEM_DEVICE = "system";

/** The id of a row's description, which its control is described by. */
const hintOf = (id: string) => `${id}-hint`;

/** A setting: its name and what it does on the left, its control on the right. */
function Row({
  children,
  description,
  id,
  label,
}: {
  children: ReactNode;
  description?: ReactNode;
  /** The control's id, so the name labels it; its description is `hintOf(id)`. */
  id: string;
  label: string;
}) {
  return (
    // Wraps where it is narrow: the control goes under its name rather than over it.
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2">
      <div className="flex min-w-0 flex-1 basis-48 flex-col gap-0.5">
        <label className="font-medium text-sm" htmlFor={id}>
          {label}
        </label>
        {description ? (
          <p className="text-muted-foreground text-xs" id={hintOf(id)}>
            {description}
          </p>
        ) : null}
      </div>
      <div className="flex min-w-0 max-w-full items-center gap-2">
        {children}
      </div>
    </div>
  );
}

/** A pick from a short list, as a select. */
function Pick({
  described,
  disabled,
  id,
  items,
  onValueChange,
  value,
}: {
  /** Whether its row has a description, which then describes it. */
  described?: boolean;
  disabled?: boolean;
  id: string;
  items: readonly { label: string; value: string }[];
  onValueChange: (value: string) => void;
  value: string;
}) {
  const pick = useCallback(
    (next: unknown) => {
      if (typeof next === "string") {
        onValueChange(next);
      }
    },
    [onValueChange]
  );
  return (
    <Select disabled={disabled} onValueChange={pick} value={value}>
      <SelectTrigger
        aria-describedby={described ? hintOf(id) : undefined}
        className="w-48 max-w-full"
        id={id}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

/** Whether a file dropped in plays in time with the song, warped in Beats from its first beat, when its tempo can be told (CLP-019). */
function WarpOnImport() {
  const id = useId();
  const [on, setOn] = useState(() => readSettings().warpOnImport);
  const change = useCallback((next: boolean) => {
    keepSettings({ warpOnImport: next });
    setOn(next);
  }, []);
  return (
    <Row
      description="A loop or a groove dropped in plays in time with the song, its tempo read from its beats. Off, every file plays as recorded."
      id={id}
      label="Warp files on import"
    >
      <Switch
        aria-describedby={hintOf(id)}
        checked={on}
        id={id}
        onCheckedChange={change}
      />
    </Row>
  );
}

function GeneralSection() {
  const { setTheme, theme = "system" } = useTheme();
  const id = useId();
  const pick = useCallback(
    (values: string[]) => {
      const [next] = values;
      if (next) {
        setTheme(next);
      }
    },
    [setTheme]
  );
  return (
    <Row id={id} label="Theme">
      <ToggleGroup
        aria-label="Theme"
        deselectable={false}
        id={id}
        onValueChange={pick}
        size="sm"
        value={[theme]}
        variant="outline"
      >
        {THEMES.map((item) => (
          <ToggleGroupItem key={item.value} value={item.value}>
            {item.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </Row>
  );
}

/** The devices of a kind the browser offers while the settings are open: named, and listed at all, once it has let the page use a microphone. */
function useDevices(open: boolean, kind: "audioinput" | "audiooutput") {
  const [devices, setDevices] = useState<
    readonly { label: string; value: string }[]
  >([]);
  useEffect(() => {
    if (!(open && navigator.mediaDevices?.enumerateDevices)) {
      return;
    }
    const read = () =>
      navigator.mediaDevices
        .enumerateDevices()
        .then((all) =>
          setDevices(
            all
              .filter(
                (device) =>
                  device.kind === kind &&
                  device.deviceId !== "" &&
                  device.deviceId !== "default"
              )
              .map((device, index) => ({
                label: device.label || `Device ${index + 1}`,
                value: device.deviceId,
              }))
          )
        )
        .catch(() => setDevices([]));
    read();
    navigator.mediaDevices.addEventListener("devicechange", read);
    return () =>
      navigator.mediaDevices.removeEventListener("devicechange", read);
  }, [kind, open]);
  return devices;
}

/** Whether an armed audio track plays its input (REC-003): not kept, so the workstation never opens on a microphone that feeds back. */
function MonitorInput({ parameter }: { parameter: Parameter }) {
  const id = useId();
  const on = useSyncExternalStore(
    parameter.subscribe,
    parameter.get,
    parameter.get
  );
  const change = useCallback(
    (next: boolean) => {
      parameter.set(next, { source: "pointer" });
    },
    [parameter]
  );
  return (
    <Row
      description="Hear the input on the armed audio tracks, through their devices. Use headphones: a microphone near speakers feeds back. Off again when the workstation loads."
      id={id}
      label="Monitor input"
    >
      <Switch
        aria-describedby={hintOf(id)}
        checked={on === true}
        id={id}
        onCheckedChange={change}
      />
    </Row>
  );
}

function AudioSection({
  monitorInput,
  onInputChange,
  open,
  status,
}: {
  monitorInput: Parameter;
  onInputChange: () => void;
  open: boolean;
  status: EngineStatus;
}) {
  const id = useId();
  const outputs = useDevices(open, "audiooutput");
  const inputs = useDevices(open, "audioinput");
  const [input, setInput] = useState(() => readSettings().input);
  const [output, setOutput] = useState(() => readSettings().output);
  const [latency, setLatency] = useState(() => readSettings().latency);
  // The latency the context runs with: a new one takes the next load.
  const [running] = useState(latency);
  const pickOutput = useCallback((value: string) => {
    const device = value === SYSTEM_DEVICE ? "" : value;
    setOutput(device);
    keepSettings({ output: device });
    playOn(device);
  }, []);
  const pickInput = useCallback(
    (value: string) => {
      const device = value === SYSTEM_DEVICE ? "" : value;
      setInput(device);
      keepSettings({ input: device });
      onInputChange();
    },
    [onInputChange]
  );
  const pickLatency = useCallback((value: string) => {
    setLatency(value as Latency);
    keepSettings({ latency: value as Latency });
  }, []);
  const reload = useCallback(() => window.location.reload(), []);
  const routable = canPickOutput();
  return (
    <>
      <Row
        description={
          routable ? undefined : "This browser plays on the system's output."
        }
        id={`${id}-output`}
        label="Output"
      >
        <Pick
          described={!routable}
          disabled={!routable}
          id={`${id}-output`}
          items={[{ label: "System output", value: SYSTEM_DEVICE }, ...outputs]}
          onValueChange={pickOutput}
          value={output || SYSTEM_DEVICE}
        />
      </Row>
      <Row
        description={
          inputs.length === 0
            ? "Listed once the browser lets the workstation use a microphone: record on an audio track, or monitor its input, to allow it."
            : "What a take on an audio track records."
        }
        id={`${id}-input`}
        label="Input"
      >
        <Pick
          described
          disabled={inputs.length === 0}
          id={`${id}-input`}
          items={[{ label: "Default input", value: SYSTEM_DEVICE }, ...inputs]}
          onValueChange={pickInput}
          value={input || SYSTEM_DEVICE}
        />
      </Row>
      <MonitorInput parameter={monitorInput} />
      <Row
        description={
          latency === running ? (
            LATENCIES.find((item) => item.value === latency)?.description
          ) : (
            <>
              Takes effect when the workstation loads again.{" "}
              <Button
                className="h-auto p-0 text-xs"
                onClick={reload}
                variant="link"
              >
                Reload now
              </Button>
            </>
          )
        }
        id={`${id}-latency`}
        label="Latency"
      >
        <Pick
          described
          id={`${id}-latency`}
          items={LATENCIES}
          onValueChange={pickLatency}
          value={latency}
        />
      </Row>
      {status.sampleRate > 0 ? (
        <p className="pt-2 text-muted-foreground text-xs tabular-nums">
          {(status.sampleRate / 1000).toFixed(1)} kHz,{" "}
          {(status.latency * 1000).toFixed(1)} ms from a frame to the speakers.
        </p>
      ) : null}
    </>
  );
}

/** A MIDI device, switched on or off: off, its notes are not heard. */
function MidiDevice({
  muted,
  name,
  onEnabledChange,
}: {
  muted: boolean;
  name: string;
  onEnabledChange: (name: string, enabled: boolean) => void;
}) {
  const id = useId();
  const change = useCallback(
    (on: boolean) => onEnabledChange(name, on),
    [name, onEnabledChange]
  );
  return (
    <Row id={id} label={name}>
      <Switch checked={!muted} id={id} onCheckedChange={change} />
    </Row>
  );
}

/** The MIDI devices the browser offers, each switched on or off: the browser asks first. */
function MidiDevices({ midi }: { midi: MidiInput }) {
  const id = useId();
  const state = useSyncExternalStore(
    midi.subscribe,
    midi.getSnapshot,
    midi.getServerSnapshot
  );
  const enable = useCallback(
    (name: string, enabled: boolean) => {
      midi.setInputEnabled(name, enabled);
      const muted = new Set(readSettings().mutedMidi);
      if (enabled) {
        muted.delete(name);
      } else {
        muted.add(name);
      }
      keepSettings({ mutedMidi: [...muted] });
    },
    [midi]
  );
  const connect = useCallback(() => midi.connect(), [midi]);
  if (!state.supported) {
    return (
      <p className="py-2 text-muted-foreground text-sm">
        This browser has no Web MIDI.
      </p>
    );
  }
  if (!state.connected) {
    return (
      <Row
        description={
          state.error ?? "The browser asks before it lets the page hear them."
        }
        id={id}
        label="MIDI devices"
      >
        <Button
          aria-describedby={hintOf(id)}
          id={id}
          onClick={connect}
          size="sm"
          variant="outline"
        >
          Connect
        </Button>
      </Row>
    );
  }
  return state.inputs.map((name) => (
    <MidiDevice
      key={name}
      muted={state.muted.includes(name)}
      name={name}
      onEnabledChange={enable}
    />
  ));
}

/** The computer's keyboard as notes, switched on or off (REC-002). */
function ComputerKeyboard({ computer }: { computer: ComputerKeys }) {
  const id = useId();
  const [on, setOn] = useState(computer.enabled);
  const change = useCallback(
    (next: boolean) => {
      computer.setEnabled(next);
      keepSettings({ computerKeys: next });
      setOn(next);
    },
    [computer]
  );
  return (
    <Row
      description="The middle row from A plays the armed MIDI tracks, the row above its black keys; Z and X move an octave, C and V the velocity. While it is on, those keys are no shortcuts."
      id={id}
      label="Play with the computer keyboard"
    >
      <Switch
        aria-describedby={hintOf(id)}
        checked={on}
        id={id}
        onCheckedChange={change}
      />
    </Row>
  );
}

function MidiSection({
  computer,
  midi,
}: {
  computer: ComputerKeys;
  midi: MidiInput;
}) {
  return (
    <>
      <MidiDevices midi={midi} />
      <ComputerKeyboard computer={computer} />
    </>
  );
}

/** Every key the workstation answers, by what it does, as this platform writes them. */
function ShortcutsSection() {
  return SHORTCUT_GROUPS.map((group) => (
    <section aria-label={group.name} className="pb-3" key={group.name}>
      <h3 className="pt-1 pb-1 font-medium text-muted-foreground text-xs">
        {group.name}
      </h3>
      <dl className="flex flex-col">
        {group.shortcuts.map((shortcut) => (
          <div
            className="flex items-center justify-between gap-4 py-1 text-sm"
            key={shortcut.name}
          >
            <dt>{shortcut.name}</dt>
            <dd>
              <KbdGroup>
                {keysOf(shortcut.keys).map((keys) => (
                  <Kbd key={keys}>{keys}</Kbd>
                ))}
              </KbdGroup>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  ));
}

/**
 * The workstation's own settings, kept in this browser, not in a project:
 * the theme, the audio output, input and latency, the MIDI devices heard, and every
 * key it answers (KEY-035).
 */
export function SettingsDialog({
  computer,
  midi,
  monitorInput,
  onInputChange,
  onOpenChange,
  onSectionChange,
  open,
  section,
  status,
}: {
  computer: ComputerKeys;
  midi: MidiInput;
  /** Whether the armed audio tracks play their input. */
  monitorInput: Parameter;
  /** Told once another audio input is picked and kept. */
  onInputChange: () => void;
  onOpenChange: (open: boolean) => void;
  onSectionChange: (section: SettingsSection) => void;
  open: boolean;
  section: SettingsSection;
  status: EngineStatus;
}) {
  const pick = useCallback(
    (value: unknown) => {
      const found = SECTIONS.find((each) => each.value === value);
      if (found) {
        onSectionChange(found.value);
      }
    },
    [onSectionChange]
  );
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>
            Kept in this browser, for every project.
          </DialogDescription>
        </DialogHeader>
        <Tabs onValueChange={pick} value={section}>
          <TabsList>
            {SECTIONS.map((each) => (
              <TabsTrigger key={each.value} value={each.value}>
                {each.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="max-h-[60svh] min-h-48 overflow-y-auto pt-2">
            <TabsContent value="general">
              <GeneralSection />
              <WarpOnImport />
            </TabsContent>
            <TabsContent value="audio">
              <AudioSection
                monitorInput={monitorInput}
                onInputChange={onInputChange}
                open={open}
                status={status}
              />
            </TabsContent>
            <TabsContent value="midi">
              <MidiSection computer={computer} midi={midi} />
            </TabsContent>
            <TabsContent value="shortcuts">
              <ShortcutsSection />
            </TabsContent>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
