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

const SYSTEM_OUTPUT = "system";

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

/** The outputs the browser offers while the settings are open: named once it has let the page use a microphone. */
function useOutputs(open: boolean) {
  const [outputs, setOutputs] = useState<
    readonly { label: string; value: string }[]
  >([]);
  useEffect(() => {
    if (!(open && navigator.mediaDevices?.enumerateDevices)) {
      return;
    }
    const read = () =>
      navigator.mediaDevices
        .enumerateDevices()
        .then((devices) =>
          setOutputs(
            devices
              .filter(
                (device) =>
                  device.kind === "audiooutput" && device.deviceId !== "default"
              )
              .map((device, index) => ({
                label: device.label || `Output ${index + 1}`,
                value: device.deviceId,
              }))
          )
        )
        .catch(() => setOutputs([]));
    read();
    navigator.mediaDevices.addEventListener("devicechange", read);
    return () =>
      navigator.mediaDevices.removeEventListener("devicechange", read);
  }, [open]);
  return outputs;
}

function AudioSection({
  open,
  status,
}: {
  open: boolean;
  status: EngineStatus;
}) {
  const id = useId();
  const outputs = useOutputs(open);
  const [output, setOutput] = useState(() => readSettings().output);
  const [latency, setLatency] = useState(() => readSettings().latency);
  // The latency the context runs with: a new one takes the next load.
  const [running] = useState(latency);
  const pickOutput = useCallback((value: string) => {
    const device = value === SYSTEM_OUTPUT ? "" : value;
    setOutput(device);
    keepSettings({ output: device });
    playOn(device);
  }, []);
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
          items={[{ label: "System output", value: SYSTEM_OUTPUT }, ...outputs]}
          onValueChange={pickOutput}
          value={output || SYSTEM_OUTPUT}
        />
      </Row>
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

function MidiSection({ midi }: { midi: MidiInput }) {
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
 * the theme, the audio output and latency, the MIDI devices heard, and every
 * key it answers (KEY-035).
 */
export function SettingsDialog({
  midi,
  onOpenChange,
  onSectionChange,
  open,
  section,
  status,
}: {
  midi: MidiInput;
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
            </TabsContent>
            <TabsContent value="audio">
              <AudioSection open={open} status={status} />
            </TabsContent>
            <TabsContent value="midi">
              <MidiSection midi={midi} />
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
