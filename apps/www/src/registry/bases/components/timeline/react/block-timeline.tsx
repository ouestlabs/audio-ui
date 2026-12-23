import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  DropdownMenuGroup,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import type { ChoiceParameter, ParameterDescriptor } from "@/engine/device";
import { createMidiInput } from "@/engine/midi";
import { pageAgent } from "@/models/agent";
import { createParameter, type Parameter } from "@/models/parameter";
import type { RecordInput } from "@/models/recording";
import type { Item } from "@/models/sequence";
import type { Track as TrackState } from "@/models/tracks";
import { transportSwitchKeys } from "@/models/transport/keys";
import { useFolded } from "@/registry/bases/audio-ui/elements/transport";
import {
  Arrangement,
  headerWidth,
} from "@/registry/bases/audio-ui/panels/arrangement";
import { ChoiceSubmenu } from "@/registry/bases/audio-ui/panels/choice-menu";
import {
  HistoryButtons,
  HistoryMenuItems,
} from "@/registry/bases/audio-ui/panels/history-buttons";
import { TransportBar } from "@/registry/bases/audio-ui/panels/transport-bar";
import {
  type ArrangementPlayer,
  createArrangementPlayer,
} from "@/registry/lib/arrangement/arrangement-player";
import { createArrangementSession } from "@/registry/lib/arrangement/arrangement-session";
import { demoArrangementSources } from "@/registry/lib/demo/demo-arrangement";
import {
  DEFAULT_KEYS_INSTRUMENT,
  KEYS_INSTRUMENT_CHOICES,
  KEYS_INSTRUMENTS,
  type KeysInstrumentId,
} from "@/registry/lib/devices/keys-instrument";
import {
  bindMonitor,
  createCodeNotes,
  createDeviceNotes,
  type NoteSource,
  noteInputOf,
} from "@/registry/lib/input/note-input";
import {
  createMicInput,
  createToneInput,
} from "@/registry/lib/input/record-input";
import { cn } from "@/registry/lib/utils";
import { webAudio } from "@/registry/lib/web-audio";

/** The keys' take lanes: three passes at its chords, which its own lane plays the second of. */
const TAKES = [
  { id: "keys-take-1", name: "Take 1" },
  { id: "keys-take-2", name: "Take 2" },
  { id: "keys-take-3", name: "Take 3" },
];

/** A song's start: drums all along, the bass from bar 3, chords from bar 5, from the second of three takes, the third begun a bar late. */
const CLIPS: Item[] = [
  {
    id: "beat",
    lane: "drums",
    length: 32,
    name: "Beat",
    source: "beat",
    start: 0,
  },
  {
    fadeIn: 1,
    id: "groove",
    lane: "bass",
    length: 24,
    name: "Groove",
    source: "groove",
    start: 8,
  },
  {
    id: "chords",
    lane: "keys",
    length: 16,
    name: "Chords",
    source: "chords-2",
    start: 16,
  },
  ...[16, 16, 12].map((length, index) => ({
    id: `chords-${index + 1}`,
    lane: `keys-take-${index + 1}`,
    length,
    name: `Chords ${index + 1}`,
    source: `chords-${index + 1}`,
    start: 32 - length,
  })),
];

/** What every track's automation can be of: its volume and its pan. */
const PARAMETERS: readonly ParameterDescriptor[] = [
  {
    default: 0,
    id: "volume",
    label: "Volume",
    max: 6,
    min: -70,
    step: 0.1,
    unit: "dB",
  },
  {
    anchor: 0,
    default: 0,
    format: (value) => {
      if (value === 0) {
        return "C";
      }
      return value < 0 ? `${-value}L` : `${value}R`;
    },
    id: "pan",
    label: "Pan",
    max: 50,
    min: -50,
    step: 1,
  },
];

/** The whole mix's volume, into the output: at its bottom, silence. */
const MAIN_VOLUME: ParameterDescriptor = {
  default: 0,
  id: "main-volume",
  label: "Main volume",
  max: 6,
  min: -70,
  step: 0.1,
  unit: "dB",
};

/** The keys' cutoff, on a log scale, and a switch of the drums': a track's own parameters, beside every track's. */
const CUTOFF: ParameterDescriptor = {
  default: 20_000,
  id: "cutoff",
  label: "Cutoff",
  max: 20_000,
  min: 20,
  scale: "log",
  unit: "Hz",
};
const ROOM: ParameterDescriptor = {
  default: false,
  id: "room",
  kind: "toggle",
  label: "Room",
};

/** The keys' cutoff opening through the chorus, the bass coming up as it enters, the drums' room on for the chorus. */
const POINTS: Item[] = [
  { id: "cutoff-1", lane: "keys/cutoff", length: 0, start: 16, value: 400 },
  {
    curve: 0.4,
    id: "cutoff-2",
    lane: "keys/cutoff",
    length: 0,
    start: 28,
    value: 12_000,
  },
  { id: "cutoff-3", lane: "keys/cutoff", length: 0, start: 32, value: 12_000 },
  { id: "volume-1", lane: "bass/volume", length: 0, start: 8, value: -24 },
  { id: "volume-2", lane: "bass/volume", length: 0, start: 12, value: 0 },
  { id: "room-1", lane: "drums/room", length: 0, start: 0, value: 0 },
  { id: "room-2", lane: "drums/room", length: 0, start: 16, value: 1 },
  { id: "room-3", lane: "drums/room", length: 0, start: 24, value: 0 },
];

/** The sections of the song, named on the markers row: where each begins, in beats. */
const MARKERS = [
  { at: 0, name: "Intro" },
  { at: 8, name: "Verse" },
  { at: 16, name: "Chorus" },
] as const;

/** What a recording of sound takes in: a note on each beat made in code, or the microphone, which the browser asks for first. */
const SOUND_INPUT: ChoiceParameter = {
  default: "tone",
  id: "sound-input",
  kind: "choice",
  label: "Record sound from",
  options: [
    { label: "Made in code", value: "tone" },
    { label: "Microphone", value: "mic" },
  ],
};

/** Where a MIDI track's notes come from, recorded and heard while it is armed: an arpeggio made in code, or the page's MIDI devices. */
const NOTES_INPUT: ChoiceParameter = {
  default: "code",
  id: "notes-input",
  kind: "choice",
  label: "Record notes from",
  options: [
    { label: "Made in code", value: "code" },
    { label: "MIDI devices", value: "midi" },
  ],
};

/** What the keys' notes play through: an instrument of the registry, at its defaults. */
const KEYS_INSTRUMENT: ChoiceParameter = {
  default: DEFAULT_KEYS_INSTRUMENT,
  id: "keys-instrument",
  kind: "choice",
  label: "Keys instrument",
  options: KEYS_INSTRUMENT_CHOICES.map((id) => ({
    label: KEYS_INSTRUMENTS[id].name,
    value: id,
  })),
};

/** A choice's value, as it changes. */
function useChosen(parameter: Parameter) {
  return String(
    useSyncExternalStore(parameter.subscribe, parameter.get, parameter.get)
  );
}

/**
 * An arrangement for a whole screen: clips of sound and of notes on tracks,
 * with take lanes, automation lanes, markers, a meter and tempo lane, a
 * loop, and the clip view under it, which edits a clip's notes or its sound;
 * a transport that plays it all, records sound or notes into the armed
 * tracks, each pass a step, and undo and redo. The page's agent reaches
 * every model: the clips, the tracks, the takes, the automation, the time,
 * the markers, the transport and the recording.
 */
/** The demo's tracks: the keys with three takes and their cutoff's automation shown. */
const TRACKS: readonly TrackState[] = [
  { id: "drums", name: "Drums", parameters: [ROOM] },
  { id: "bass", name: "Bass" },
  {
    automation: ["cutoff"],
    automationShown: true,
    id: "keys",
    kind: "midi",
    name: "Keys",
    parameters: [CUTOFF],
    takes: TAKES,
  },
];

export default function BlockTimeline() {
  // What a recording takes in and the keys play through: choices of the bar, which the agent reaches too.
  const { keysInstrument, notesInput, soundInput, volume } = useMemo(
    () => ({
      keysInstrument: createParameter(KEYS_INSTRUMENT),
      notesInput: createParameter(NOTES_INPUT),
      soundInput: createParameter(SOUND_INPUT),
      // The whole mix's volume, beside the tempo.
      volume: createParameter(MAIN_VOLUME),
    }),
    []
  );
  // The microphone and the MIDI keys need no transport: what is chosen until the session's tone and code are made.
  const mic = useMemo(() => createMicInput(() => webAudio.getContext()), []);
  const midi = useMemo(() => createDeviceNotes(createMidiInput()), []);
  const input = useRef<RecordInput>(mic);
  const notes = useRef<NoteSource>(midi);
  // How a key of the clip view is heard, once the player is made after it.
  const played = useRef<ArrangementPlayer["monitor"]>(undefined);
  const session = useMemo(
    () =>
      createArrangementSession({
        context: () => webAudio.getContext(),
        data: {
          clips: CLIPS,
          length: 32,
          markers: MARKERS,
          points: POINTS,
          sources: demoArrangementSources(),
          tracks: TRACKS,
        },
        header: headerWidth,
        input: { start: () => input.current.start() },
        notes: noteInputOf(() => notes.current),
        parameters: PARAMETERS,
        play: (into, event) => played.current?.(into, event),
      }),
    []
  );
  useEffect(() => session.mount(), [session]);
  const {
    automation,
    history,
    meter,
    recording,
    sequence,
    sources,
    tracks,
    transport,
  } = session;
  const tone = useMemo(() => createToneInput(transport), [transport]);
  const code = useMemo(() => createCodeNotes(transport), [transport]);
  input.current = useChosen(soundInput) === "mic" ? mic : tone;
  const notesFrom = useChosen(notesInput) === "midi" ? midi : code;
  notes.current = notesFrom;
  // The arrangement heard as the transport plays, on the page's context.
  const instrument = useChosen(keysInstrument) as KeysInstrumentId;
  const heard = useRef(instrument);
  heard.current = instrument;
  const [player, setPlayer] = useState<ArrangementPlayer>();
  useEffect(() => {
    const made = createArrangementPlayer({
      automation,
      context: () => webAudio.getContext(),
      // Its tracks play no device: their notes play through the instrument.
      devices: () => undefined,
      instrument: heard.current,
      meter,
      sequence,
      sources,
      tracks,
      transport,
      volume,
    });
    setPlayer(made);
    played.current = made.monitor;
    return () => {
      played.current = undefined;
      made.dispose();
    };
  }, [automation, meter, sequence, sources, tracks, transport, volume]);
  useEffect(() => player?.setInstrument(instrument), [player, instrument]);
  // An armed MIDI track plays the notes coming in, recording or not.
  useEffect(
    () =>
      player &&
      bindMonitor({ monitor: player.monitor, source: notesFrom, tracks }),
    [player, notesFrom, tracks]
  );
  // The bar's own choices, beside the session's models.
  useEffect(() => {
    const agent = pageAgent();
    const stops = [
      agent.register(volume),
      agent.register(soundInput),
      agent.register(notesInput),
      agent.register(keysInstrument),
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [keysInstrument, notesInput, soundInput, volume]);

  const bar = useRef<HTMLDivElement>(null);
  const folded = useFolded(bar);

  return (
    <div className="cn-audio-panel flex h-full min-h-144 w-full min-w-0 flex-col overflow-hidden border bg-card">
      <div
        className="@container/bar flex shrink-0 items-center justify-between gap-6 border-b px-3 py-2 @max-2xl/bar:gap-2"
        ref={bar}
      >
        <div className="min-w-0 flex-1" data-agent-hidden>
          <TransportBar
            automatable
            countable
            menu={
              <>
                {folded ? (
                  <>
                    <HistoryMenuItems history={history} />
                    <DropdownMenuSeparator />
                  </>
                ) : null}
                <DropdownMenuGroup>
                  <ChoiceSubmenu parameter={soundInput} />
                  <ChoiceSubmenu parameter={notesInput} />
                  <ChoiceSubmenu parameter={keysInstrument} />
                </DropdownMenuGroup>
              </>
            }
            meter={meter}
            metronomable
            punchable
            recording={recording}
            shortcuts={transportSwitchKeys}
            transport={transport}
            volume={volume}
          />
        </div>
        {/* Where the bar has no room, the history goes into the transport's ⋯: it stays mounted, for its keys. */}
        <div className={cn("shrink-0", folded && "hidden")}>
          <HistoryButtons history={history} />
        </div>
      </div>
      {/* What it shows takes the height it is given, adding none: the clip view opens in its share of it. A basis in px (`flex-1`'s is a share): the browser would otherwise lay the arrangement out twice, first with no height. */}
      <div className="relative min-h-0 flex-1 basis-0">
        <div className="absolute inset-0">
          <Arrangement session={session} />
        </div>
      </div>
    </div>
  );
}
