import type { ShortcutChanges } from "@/lib/daw/shortcuts";
import { webAudio } from "@/lib/web-audio";

/** How the audio context trades latency for steadiness: what the browser makes it with. */
export type Latency = "interactive" | "balanced" | "playback";

export const LATENCIES: readonly {
  description: string;
  label: string;
  value: Latency;
}[] = [
  {
    description: "Plays a key the soonest, with the most to compute in time.",
    label: "Lowest",
    value: "interactive",
  },
  { description: "Between the two.", label: "Balanced", value: "balanced" },
  {
    description: "Waits longest, so a heavy set plays without breaking up.",
    label: "Steadiest",
    value: "playback",
  },
];

/** The workstation's own settings, kept in this browser, not in a project. */
export interface Settings {
  /** Whether the computer's keyboard plays notes (REC-002). */
  computerKeys: boolean;
  /** The audio input a take records from, by device id: empty for the browser's default. */
  input: string;
  latency: Latency;
  /** The MIDI devices switched off, by name. */
  mutedMidi: readonly string[];
  /** The audio output, by device id: empty for the system's. */
  output: string;
  /** Whether the notes played go into the MIDI clips they are played over (REC-009). */
  overdub: boolean;
  /** The grid the notes recorded start on, in beats: 0 for none (REC-009). */
  recordQuantize: number;
  /** The keys the user gave commands, only those that differ (KEY-035). */
  shortcuts: ShortcutChanges;
  /** Whether a file dropped in is warped in time with the song when its tempo can be told (CLP-019). */
  warpOnImport: boolean;
}

const DEFAULTS: Settings = {
  computerKeys: false,
  input: "",
  latency: "interactive",
  mutedMidi: [],
  output: "",
  overdub: false,
  recordQuantize: 0,
  shortcuts: {},
  warpOnImport: true,
};
const KEPT = "audio-ui-daw:settings";

export function readSettings(): Settings {
  try {
    // Where the browser refuses storage, its very name throws.
    if (typeof localStorage === "undefined") {
      return DEFAULTS;
    }
    return {
      ...DEFAULTS,
      ...(JSON.parse(localStorage.getItem(KEPT) ?? "{}") as Partial<Settings>),
    };
  } catch {
    return DEFAULTS;
  }
}

export function keepSettings(change: Partial<Settings>) {
  try {
    localStorage.setItem(
      KEPT,
      JSON.stringify({ ...readSettings(), ...change })
    );
  } catch {
    // Refused: the settings just won't come back.
  }
}

let running: Latency = DEFAULTS.latency;

/** The latency the page's audio context is made with: another one kept since takes the next load. */
export const runningLatency = () => running;

/** Gives the audio context the latency kept: call it before anything asks for the context, as the page opens. */
export function configureAudio() {
  running = readSettings().latency;
  webAudio.configure({ latencyHint: running });
}

/** An audio context that can play on another output than the system's: not every browser can. */
type Routable = AudioContext & { setSinkId: (id: string) => Promise<void> };

const routable = (context: AudioContext | null): context is Routable =>
  context !== null && "setSinkId" in context;

/** Whether this browser can pick the output the workstation plays on. */
export const canPickOutput = () =>
  typeof AudioContext !== "undefined" && "setSinkId" in AudioContext.prototype;

/** Plays on the output `id`, the system's when empty. A device gone since plays on the system's. */
export async function playOn(id: string) {
  const context = webAudio.getContext();
  if (!routable(context)) {
    return;
  }
  try {
    await context.setSinkId(id);
  } catch {
    await context.setSinkId("").catch(() => undefined);
  }
}
