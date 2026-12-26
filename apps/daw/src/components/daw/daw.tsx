import { plus } from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import {
  createResizableController,
  type ResizableSize,
} from "@ui-sdk/react/resizable";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { toast } from "sonner";
import { Arrangement, headerWidth } from "@/components/audio-ui/arrangement";
import { Mixer } from "@/components/audio-ui/mixer";
import { TrackChain } from "@/components/audio-ui/track-chain";
import { EngineLine, useEngineStatus } from "@/components/daw/engine-line";
import { LibraryPanel } from "@/components/daw/library-panel";
import { PanelBar, type PanelView } from "@/components/daw/panel-strip";
import { TopBar } from "@/components/daw/top-bar";
import { Toaster } from "@/components/toaster";
import { Button } from "@/components/ui/button";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import {
  type ArrangementPlayer,
  createArrangementPlayer,
} from "@/lib/arrangement-player";
import {
  type ArrangementData,
  type ArrangementSession,
  createArrangementSession,
} from "@/lib/arrangement-session";
import type { SoundNames } from "@/lib/clip-editor";
import { createComputerKeys, mergeNotes } from "@/lib/daw/computer-keys";
import { canUseFolders } from "@/lib/daw/folder";
import { layScores } from "@/lib/daw/lay";
import { deviceAt, NEW_INSTRUMENT } from "@/lib/daw/project";
import type { ProjectSample, SavedName } from "@/lib/daw/project-file";
import { playOn, readSettings } from "@/lib/daw/settings";
import {
  canStore,
  createStoredSounds,
  keeperOf,
  keepsInFile,
  loadSamples,
  samplesPath,
  saveLeaves,
  saveSamples,
} from "@/lib/daw/storage";
import { describeDevice, libraryDevice } from "@/lib/device-library";
import { drumKit } from "@/lib/drum-kit";
import type { ParameterDescriptor } from "@/lib/engine/device";
import { createMidiInput } from "@/lib/engine/midi";
import { DEFAULT_TEMPO } from "@/lib/engine/time";
import { pageAgent } from "@/lib/models/agent";
import { createPlayed } from "@/lib/models/automation/played";
import { createDeviceChains, type DeviceChains } from "@/lib/models/chain";
import { DRUM_RACK_DEVICE, RACK_DEVICE } from "@/lib/models/chain/rack";
import { createParameter } from "@/lib/models/parameter";
import { createLevels, type Levels } from "@/lib/models/signal/levels";
import {
  type AudioSource,
  channelCountOf,
  framesOf,
  keptOf,
} from "@/lib/models/sources";
import { MAIN_TRACK, type Tracks } from "@/lib/models/tracks";
import { positionSourceOf } from "@/lib/models/transport";
import { bindMonitor, createDeviceNotes, noteInputOf } from "@/lib/note-input";
import { bindInputMonitor, createMicInput } from "@/lib/record-input";
import { webAudio } from "@/lib/web-audio";
import { DropOverlay } from "./drop-overlay";
import { ExportDialog } from "./export-dialog";
import { SettingsDialog, type SettingsSection } from "./settings-dialog";
import { useAppKeys } from "./use-app-keys";
import { useAutosave } from "./use-autosave";
import { useDawproject } from "./use-dawproject";
import { createMainOutput, type MainOutput, useExport } from "./use-export";
import {
  dropOnPad,
  type KeepSound,
  readScores,
  useFileDrop,
} from "./use-file-drop";
import { type OpenProject, useProjectFolder } from "./use-project-folder";
import { useSavedState } from "./use-saved-view";
import { useShortcuts } from "./use-shortcuts";

/** Neither panel scrolls: the arrangement and the views scroll inside themselves. */
const UNSCROLLED = { overflow: "hidden" } as const;

/** What every track's channel has: its volume and its pan. */
const TRACK_PARAMETERS: readonly ParameterDescriptor[] = [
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

/** Whether an armed audio track plays its input (REC-003): off as the workstation opens, since a microphone near speakers would feed back. */
const MONITOR_INPUT: ParameterDescriptor = {
  default: false,
  id: "monitor-input",
  kind: "toggle",
  label: "Monitor input",
};

/** Below this share of the height, a panel opened is given its first height again. */
const OPEN_SHARE = 25;

const PANEL_VIEWS: readonly PanelView[] = ["devices", "mixer"];

const NONE: readonly ProjectSample[] = [];
const NO_NAMES: readonly SavedName[] = [];

const BY_KEYBOARD = { source: "keyboard" } as const;

/** Cmd+L (KEY-004): the loop over the stretch selected, or around the clips selected, on; with neither, the loop switched on or off where it is. */
function loopSelection({ selected, sequence, transport }: ArrangementSession) {
  const { range } = selected.get();
  const { loop } = transport.state();
  if (range) {
    return transport.loop(range[0], range[1], BY_KEYBOARD);
  }
  const picked = sequence.selection();
  const clips = sequence.get().filter((clip) => picked.includes(clip.id));
  if (clips.length > 0) {
    return transport.loop(
      Math.min(...clips.map((clip) => clip.start)),
      Math.max(...clips.map((clip) => clip.start + clip.length)),
      BY_KEYBOARD
    );
  }
  return loop.on
    ? transport.loop(false, undefined, BY_KEYBOARD)
    : transport.loop(loop.start, loop.end, BY_KEYBOARD);
}

/** Cmd+Option+3 (KEY-023): the clip view shown or hidden. */
function toggleClipView({ clipView }: ArrangementSession) {
  return clipView.get().open
    ? clipView.close(BY_KEYBOARD)
    : clipView.open(undefined, BY_KEYBOARD);
}

/** What an export renders, said (EXP-002): the stretch selected, or the song. */
function rangeSaid({ selected }: ArrangementSession) {
  return selected.get().range ? "The stretch selected" : "The song";
}

/**
 * What closes a track's chain, after its last device: a press puts an empty
 * rack there (DEV-010). A track with no devices says where one comes from.
 */
function AddRack({ chains, track }: { chains: DeviceChains; track: string }) {
  const emptyNow = useCallback(
    () => chains.devices(track).length === 0,
    [chains, track]
  );
  const empty = useSyncExternalStore(chains.subscribe, emptyNow, emptyNow);
  const add = useCallback(
    () => chains.add(track, RACK_DEVICE, undefined, { source: "pointer" }),
    [chains, track]
  );
  const button = (
    <Button onClick={add} size="sm" variant="outline">
      <GlyphIcon aria-hidden="true" className="size-4" glyph={plus} />
      Rack
    </Button>
  );
  return empty ? (
    <div className="mx-auto flex flex-col items-center gap-2 self-center">
      <p className="text-muted-foreground text-sm">
        Drag a device from the library here, or start with a rack.
      </p>
      {button}
    </div>
  ) : (
    <div className="mx-3 self-center">{button}</div>
  );
}

/** Each track's levels, made the first time a meter asks, and the main output's under `null`. */
function levelsBook(tracks: Tracks) {
  const byTrack = new Map<string | null, Levels>();
  return (track: string | null) => {
    let found = byTrack.get(track);
    if (!found) {
      const name =
        track === null ? "Main" : (tracks.trackOf(track)?.name ?? track);
      found = createLevels({
        id: `${track ?? "main"}-level`,
        label: `${name} level`,
        // The main output reads the mix's loudness too (MIX-025).
        loudness: track === null,
      });
      byTrack.set(track, found);
    }
    return found;
  };
}

/** The player measures every track, and a track added later as soon as it is there, and hands the main output to `main`. */
function listenToEveryTrack(
  player: ArrangementPlayer,
  tracks: Tracks,
  levelsOf: (track: string | null) => Levels,
  main: MainOutput
) {
  const listening = new Map<string | null, () => void>();
  const follow = () => {
    const now = new Set<string | null>([
      null,
      ...tracks.get().map((track) => track.id),
    ]);
    for (const [track, stop] of listening) {
      if (!now.has(track)) {
        stop();
        listening.delete(track);
      }
    }
    for (const track of now) {
      if (!listening.has(track)) {
        listening.set(
          track,
          player.listen(track, track === null ? main : levelsOf(track))
        );
      }
    }
  };
  follow();
  const unsubscribe = tracks.subscribe(follow);
  return () => {
    unsubscribe();
    for (const stop of listening.values()) {
      stop();
    }
  };
}

/** The track the selection is on, which the device view shows: the first track while nothing is selected. */
function useSelectedTrack({ selected, tracks }: ArrangementSession) {
  const head = useSyncExternalStore(
    selected.subscribe,
    () => selected.get().head.track,
    () => selected.get().head.track
  );
  const list = useSyncExternalStore(tracks.subscribe, tracks.get, tracks.get);
  return list.find((track) => track.id === head) ?? list[0];
}

export interface DawProps {
  /** The folder of the disk the project belongs to, when it has one. */
  folder?: FileSystemDirectoryHandle | null;
  /** The project it opens. */
  initial: ArrangementData;
  /** The main output's volume it opens with, in dB. @default 0 */
  mainVolume?: number;
  /** The sounds the edits of the sounds of `initial` open by name, in memory, as a project folder brings them. */
  names?: SoundNames;
  /** Asks for an empty project in this one's place. */
  onNew: () => void;
  /** Asks for the project `read` brings, from a folder or a file named `name`, in this one's place. */
  onOpen: OpenProject;
  /** The file of each sound the edits of the sounds of `initial` open by name, in the browser's storage. */
  storedNames?: readonly SavedName[];
  /** The file of each sound of `initial` whose samples the browser's storage holds as they are. */
  storedSounds?: readonly ProjectSample[];
}

/**
 * The workstation over the models: one arrangement session, its tracks
 * mixed and played through their device chains by the arrangement's player,
 * drawn by the registry's arrangement, mixer and device chain, with the
 * library of devices on the left.
 */
export function Daw({
  folder: openedIn = null,
  initial,
  mainVolume = 0,
  onNew,
  names,
  onOpen,
  storedNames = NO_NAMES,
  storedSounds = NONE,
}: DawProps) {
  // The input picked in the settings, read as each take starts.
  const mic = useMemo(
    () =>
      createMicInput(
        () => webAudio.getContext(),
        () => readSettings().input || undefined
      ),
    []
  );
  // The page's MIDI devices, those switched off in the settings still off.
  const midi = useMemo(() => {
    const made = createMidiInput();
    for (const name of readSettings().mutedMidi) {
      made.setInputEnabled(name, false);
    }
    return made;
  }, []);
  // The computer's keyboard plays too, once switched on in the settings (REC-002).
  const computer = useMemo(() => {
    const made = createComputerKeys();
    made.setEnabled(readSettings().computerKeys);
    return made;
  }, []);
  useEffect(() => computer.attach(), [computer]);
  const keys = useMemo(
    () => mergeNotes([createDeviceNotes(midi), computer]),
    [computer, midi]
  );
  // How a key of the clip view is heard, once the player is made after the session.
  const played = useRef<ArrangementPlayer["monitor"]>(undefined);
  // The files of the sounds' samples, as `initial` was kept: those of a sound kept in a file are read from it.
  const stored = useMemo(() => {
    const made = createStoredSounds();
    for (const source of initial.sources ?? []) {
      const kept = storedSounds.find((sample) => sample.id === source.id);
      if (kept && source.kind === "audio") {
        made.hold(source, kept.path);
      }
    }
    for (const saved of storedNames) {
      made.holdName(saved);
    }
    return made;
  }, [initial, storedNames, storedSounds]);
  const session = useMemo(
    () =>
      createArrangementSession({
        context: () => webAudio.getContext(),
        data: initial,
        describe: describeDevice,
        // A new MIDI track holds an instrument; one with none has no output (MIX-024). A sequencer track holds a drum kit, its pads the rows of its patterns.
        devicesOf: (track) => {
          if (track.kind === "sequencer") {
            return [
              {
                device: DRUM_RACK_DEVICE,
                id: `${track.id}-drum-rack`,
                instrument: true,
                rack: drumKit(track.id),
                state: {},
              },
            ];
          }
          return track.kind === "midi"
            ? [deviceAt(`${track.id}-instrument`, NEW_INSTRUMENT)]
            : [];
        },
        // The view turns with the playhead as it plays (TRN-014).
        follow: true,
        header: headerWidth,
        input: mic,
        // The first sound of a sound edited is kept in the storage, a long one read from its file when an edit needs it (CLP-025).
        keeper: keeperOf(stored),
        // A long sound kept in the storage is read from its file when it is edited (CLP-025): those samples are that file's.
        load: async (source) => {
          const file = stored.fileOf(source);
          const channels = file
            ? await loadSamples(file, channelCountOf(source))
            : null;
          if (file && channels) {
            stored.hold({ channels }, file);
          }
          return channels;
        },
        names,
        notes: noteInputOf(() => keys),
        parameters: TRACK_PARAMETERS,
        play: (into, event) => played.current?.(into, event),
        silent: true,
      }),
    [initial, keys, mic, names, stored]
  );
  useEffect(() => session.mount(), [session]);
  // How the notes played are recorded, as the settings keep it (REC-009).
  useEffect(() => {
    const { overdub, recordQuantize } = readSettings();
    session.recording.setOverdub(overdub);
    session.recording.setQuantize(recordQuantize);
  }, [session]);
  const { automation, meter, recording, sequence, sources, tracks, transport } =
    session;
  const volume = useMemo(() => {
    const made = createParameter(MAIN_VOLUME);
    made.set(mainVolume, { source: "programmatic" });
    return made;
  }, [mainVolume]);
  const saved = useAutosave(session, volume, stored);
  const files = useProjectFolder({ onOpen, openedIn, session, volume });
  const chains = useMemo(
    () => createDeviceChains({ describe: describeDevice, tracks }),
    [tracks]
  );
  // A long sound dropped is kept in a file of the storage, not in memory (CLP-025).
  const keep = useCallback<KeepSound>(
    async (channels, rate) => {
      if (
        !(
          canStore() &&
          keepsInFile(channels.length, channels[0]?.length ?? 0, rate)
        )
      ) {
        return null;
      }
      const kept = keptOf(channels);
      const file = stored.nameOf("sound");
      // Held before it is written, so a save under way leaves it.
      stored.hold({ kept }, file);
      try {
        await saveSamples(file, channels);
        await saveLeaves(file, kept.leaves);
        return kept;
      } catch {
        return null;
      }
    },
    [stored]
  );
  const drops = useFileDrop(session, chains, keep);
  // MIDI files and scores picked in the menu go as on the add-track button, from the insert marker (MID-009).
  const importScores = useCallback(
    async (picked: File[]) =>
      layScores(session, chains, await readScores(picked), {
        at: session.selected.get().marker,
      }),
    [chains, session]
  );
  const levelsOf = useMemo(() => levelsBook(tracks), [tracks]);
  // What the automation plays, which the mixer and the devices' controls follow.
  const automated = useMemo(
    () =>
      createPlayed({
        automation,
        position: positionSourceOf(transport),
        tracks,
      }),
    [automation, tracks, transport]
  );
  // The main output goes to its meter.
  const main = useMemo(() => createMainOutput(), []);
  useEffect(() => main.add(levelsOf(null)), [levelsOf, main]);
  // A long sound kept in the storage is read from its file as it plays, and as it is exported (CLP-025).
  const streamed = useCallback(
    (source: AudioSource) => {
      const file = stored.fileOf(source);
      return file &&
        keepsInFile(channelCountOf(source), framesOf(source), source.rate)
        ? {
            channels: channelCountOf(source),
            length: framesOf(source),
            path: samplesPath(file),
            sampleRate: source.rate,
          }
        : undefined;
    },
    [stored]
  );
  const renderModels = useMemo(
    () => ({
      automation,
      devices: libraryDevice,
      meter,
      sequence,
      sources,
      streamed,
      tracks,
      transport,
      volume,
    }),
    [automation, meter, sequence, sources, streamed, tracks, transport, volume]
  );
  const exporter = useExport({
    models: renderModels,
    name: files.folder?.name ?? "Song",
    session,
  });
  const exchange = useDawproject({
    name: files.folder?.name ?? "Song",
    onOpen,
    session,
    volume,
  });
  const [exportOpen, setExportOpen] = useState(false);
  const { exporting } = exporter;
  // While one runs, its keys do nothing, as its menu item does.
  const openExport = useCallback(() => {
    if (!exporting) {
      setExportOpen(true);
    }
  }, [exporting]);
  const [settings, setSettings] = useState<{
    open: boolean;
    section: SettingsSection;
  }>({ open: false, section: "general" });
  const openSettings = useCallback(
    () => setSettings((current) => ({ ...current, open: true })),
    []
  );
  const openShortcuts = useCallback(
    () => setSettings({ open: true, section: "shortcuts" }),
    []
  );
  const settingsOpenChange = useCallback(
    (open: boolean) => setSettings((current) => ({ ...current, open })),
    []
  );
  const pickSection = useCallback(
    (section: SettingsSection) =>
      setSettings((current) => ({ ...current, section })),
    []
  );
  // The output picked in the settings, as the workstation opens.
  useEffect(() => {
    const { output } = readSettings();
    if (output) {
      playOn(output);
    }
  }, []);
  const [player, setPlayer] = useState<ArrangementPlayer>();
  useEffect(() => {
    const made = createArrangementPlayer({
      automation,
      context: () => webAudio.getContext(),
      devices: libraryDevice,
      // A MIDI track with no instrument plays nothing (MIX-024).
      instrument: null,
      meter,
      sequence,
      sources,
      streamed,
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
  }, [
    automation,
    meter,
    sequence,
    sources,
    streamed,
    tracks,
    transport,
    volume,
  ]);
  // Each channel's meter reads its own track.
  useEffect(
    () =>
      player ? listenToEveryTrack(player, tracks, levelsOf, main) : undefined,
    [levelsOf, main, player, tracks]
  );
  // An armed MIDI track plays the keys coming in, recording or not.
  useEffect(
    () =>
      player && bindMonitor({ monitor: player.monitor, source: keys, tracks }),
    [keys, player, tracks]
  );
  // With Monitor input on, an armed audio track plays its input, recording or not.
  const monitorInput = useMemo(() => createParameter(MONITOR_INPUT), []);
  const inputMonitor = useRef<ReturnType<typeof bindInputMonitor>>(undefined);
  useEffect(() => {
    if (!player) {
      return;
    }
    const bound = bindInputMonitor({
      input: mic,
      monitorInput: player.monitorInput,
      on: monitorInput,
      refused: () => {
        monitorInput.set(false, { source: "programmatic" });
        toast(
          "The input could not open: the browser refused the microphone, or there is none."
        );
      },
      tracks,
    });
    inputMonitor.current = bound;
    return () => {
      inputMonitor.current = undefined;
      bound.stop();
    };
  }, [mic, monitorInput, player, tracks]);
  const reopenInput = useCallback(() => inputMonitor.current?.reopen(), []);
  // A take whose input was refused says why it did not start.
  useEffect(() => {
    let { error } = recording.get();
    return recording.subscribe(() => {
      const now = recording.get().error;
      if (now && now !== error) {
        toast(now);
      }
      error = now;
    });
  }, [recording]);
  // The page's agent reaches the chains, the main volume and the input's monitoring, beside the session's models.
  useEffect(() => {
    const agent = pageAgent();
    const stops = [
      agent.register(chains),
      agent.register(volume),
      agent.register(monitorInput),
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [chains, monitorInput, volume]);

  const selected = useSelectedTrack(session);
  // The main track's devices, shown from the mixer's Main, until a track is picked again.
  const [mainShown, setMainShown] = useState(false);
  useEffect(
    () =>
      session.selected.subscribe((change) => {
        if (change.type === "commit") {
          setMainShown(false);
        }
      }),
    [session]
  );
  // The track whose devices the device view shows, and the library adds to.
  const chained = mainShown ? tracks.trackOf(MAIN_TRACK) : selected;
  const pickDevice = useCallback(
    (device: string) => {
      if (!chained) {
        return;
      }
      const added = chains.add(chained.id, device, undefined, {
        source: "pointer",
      });
      if (!added.ok) {
        toast(added.error);
      }
    },
    [chained, chains]
  );
  // A recording dropped on a drum rack's pad plays there (DEV-013).
  const padFiles = useCallback(
    (drums: string, note: number, dropped: File[]) => {
      const context = webAudio.getContext();
      if (chained && context) {
        dropOnPad(
          session,
          chains,
          context,
          { note, rack: drums, track: chained.id },
          dropped
        );
      }
    },
    [chained, chains, session]
  );
  const bpm = useSyncExternalStore(
    transport.subscribe,
    () => transport.state().bpm,
    () => transport.state().bpm
  );
  const tempo = useMemo(() => ({ ...DEFAULT_TEMPO, bpm }), [bpm]);
  const noteOn = useCallback(
    (pitch: number, velocity: number) =>
      selected && player?.monitor([selected.id], { on: true, pitch, velocity }),
    [player, selected]
  );
  const noteOff = useCallback(
    (pitch: number) =>
      selected &&
      player?.monitor([selected.id], { on: false, pitch, velocity: 0 }),
    [player, selected]
  );

  const [libraryOpen, setLibraryOpen] = useSavedState("libraryOpen", true);
  const librarySearch = useRef<HTMLInputElement>(null);
  const [shown, setShown] = useSavedState("panelView", "devices", (view) =>
    PANEL_VIEWS.includes(view)
  );
  const [folded, setFolded] = useSavedState("panelFolded", false);
  // Folded, the panel is no taller than its bar; unfolded, as tall as it was.
  const [panels] = useState(createResizableController);
  // Read once: a size given anew while the line is dragged would restart the drag.
  const [startSize] = useState<ResizableSize>(() =>
    folded ? "2.5rem" : "40%"
  );
  useEffect(() => {
    if (folded !== panels.isCollapsed("panel")) {
      if (folded) {
        panels.collapse("panel");
      } else {
        panels.expand("panel");
        // Opened with no height of its own yet, as after a reload: as tall as at first.
        if ((panels.getLayout()[1] ?? 0) < OPEN_SHARE) {
          panels.resize("panel", "40%");
        }
      }
    }
  }, [folded, panels]);
  // Dragged down to its bar, it is folded; dragged up from it, unfolded.
  const followFold = useCallback(
    () => setFolded(panels.isCollapsed("panel")),
    [panels, setFolded]
  );
  const pickView = useCallback(
    (view: unknown) => {
      if (PANEL_VIEWS.includes(view as PanelView)) {
        setShown(view as PanelView);
        setFolded(false);
      }
    },
    [setFolded, setShown]
  );
  // A channel's name in the mixer shows its track's devices.
  const showDevices = useCallback(
    (track: string) => {
      if (track === MAIN_TRACK) {
        setMainShown(true);
      } else {
        session.selected.selectTrack(track, false, { source: "mouse" });
      }
      pickView("devices");
    },
    [pickView, session]
  );
  const status = useEngineStatus();
  // The panel under the arrangement shows the view asked, or folds when it shows it already.
  const togglePanel = useCallback(
    (view: PanelView) => {
      if (shown === view && !folded) {
        setFolded(true);
      } else {
        setShown(view);
        setFolded(false);
      }
    },
    [folded, setFolded, setShown, shown]
  );
  // The clip view and the devices in turn, one in place of the other (KEY-022).
  const switchDetail = () => {
    if (session.clipView.get().open) {
      session.clipView.close(BY_KEYBOARD);
      pickView("devices");
    } else {
      session.clipView.open(undefined, BY_KEYBOARD);
      setFolded(true);
    }
  };
  const shortcuts = useShortcuts();
  const appCommands = {
    audioTrack: () => tracks.add(undefined, undefined, BY_KEYBOARD, "audio"),
    clipView: () => toggleClipView(session),
    detailView: switchDetail,
    deviceView: () => togglePanel("devices"),
    export: openExport,
    follow: () => session.follow.set(undefined, BY_KEYBOARD),
    library: () => setLibraryOpen((open) => !open),
    loopSelection: () => loopSelection(session),
    midiTrack: () => tracks.add(undefined, undefined, BY_KEYBOARD, "midi"),
    mixer: () => togglePanel("mixer"),
    returnTrack: () => tracks.add(undefined, undefined, BY_KEYBOARD, "return"),
    sequencerTrack: () =>
      tracks.add(undefined, undefined, BY_KEYBOARD, "sequencer"),
    settings: openSettings,
    // Where the browser cannot write a folder, it keeps these keys.
    ...(canUseFolders()
      ? { open: files.open, save: files.save, saveAs: files.saveAs }
      : {}),
  };
  useAppKeys(appCommands, shortcuts.keymap.app);

  return (
    <>
      <div className="flex h-svh flex-col">
        <TopBar
          commands={appCommands}
          exporting={exporting}
          keymap={shortcuts.keymap}
          onExport={openExport}
          onExportProject={exchange.exportProject}
          onImport={importScores}
          onImportProject={exchange.importProject}
          onNew={onNew}
          onSettings={openSettings}
          onShortcuts={openShortcuts}
          {...(canUseFolders()
            ? { onOpen: files.open, onSave: files.save, onSaveAs: files.saveAs }
            : {})}
          session={session}
        />
        <div className="flex min-h-0 flex-1">
          <LibraryPanel
            onOpenChange={setLibraryOpen}
            onPick={pickDevice}
            open={libraryOpen}
            searchRef={librarySearch}
          />
          <main className="flex min-h-0 min-w-0 flex-1 flex-col">
            {/* The arrangement over the device view or the mixer, the line between them dragged to share the height. */}
            <ResizablePanelGroup
              className="min-h-0 flex-1"
              controller={panels}
              onLayoutChange={followFold}
              orientation="vertical"
            >
              <ResizablePanel
                className="flex flex-col"
                id="arrangement"
                minSize="8rem"
                style={UNSCROLLED}
              >
                {/* Audio files dropped on it are clips of new sounds, MIDI files and scores clips of notes. */}
                <div
                  className="cn-audio-panel relative min-h-0 flex-1 bg-background"
                  ref={drops.dropsOn}
                >
                  <div className="absolute inset-0">
                    <Arrangement
                      chains={chains}
                      levelsOf={levelsOf}
                      session={session}
                      shortcuts={shortcuts.keymap}
                    />
                  </div>
                  <DropOverlay line={drops.line} readings={drops.readings} />
                </div>
              </ResizablePanel>
              <ResizableHandle className="z-10" />
              <ResizablePanel
                className="flex flex-col"
                collapsedSize="2.5rem"
                collapsible
                defaultSize={startSize}
                id="panel"
                maxSize="70%"
                minSize="10rem"
                style={UNSCROLLED}
              >
                <Tabs
                  className="h-full gap-0"
                  onValueChange={pickView}
                  value={shown}
                >
                  <PanelBar
                    folded={folded}
                    onFoldedChange={setFolded}
                    title={shown === "devices" ? chained?.name : "Mixer"}
                  />
                  {folded ? null : (
                    <>
                      <TabsContent
                        className="cn-audio-panel min-h-0 bg-muted/30"
                        value="devices"
                      >
                        {chained ? (
                          <TrackChain
                            chains={chains}
                            end={<AddRack chains={chains} track={chained.id} />}
                            onNoteOff={noteOff}
                            onNoteOn={noteOn}
                            onPadFiles={padFiles}
                            played={automated}
                            tempo={tempo}
                            track={chained.id}
                          />
                        ) : null}
                      </TabsContent>
                      <TabsContent
                        className="cn-audio-panel min-h-0"
                        value="mixer"
                      >
                        <Mixer
                          levelsOf={levelsOf}
                          main={volume}
                          onShowDevices={showDevices}
                          played={automated}
                          tracks={tracks}
                        />
                      </TabsContent>
                    </>
                  )}
                </Tabs>
              </ResizablePanel>
            </ResizablePanelGroup>
          </main>
        </div>
        <EngineLine saved={saved} status={status} />
      </div>
      <SettingsDialog
        computer={computer}
        midi={midi}
        monitorInput={monitorInput}
        onInputChange={reopenInput}
        onOpenChange={settingsOpenChange}
        onSectionChange={pickSection}
        open={settings.open}
        section={settings.section}
        shortcuts={shortcuts}
        status={status}
      />
      <ExportDialog
        onExport={exporter.start}
        onOpenChange={setExportOpen}
        open={exportOpen}
        range={rangeSaid(session)}
      />
      <Toaster />
    </>
  );
}
