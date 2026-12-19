import { useSway, Wordmark } from "@audio-ui/brand/wordmark";
import { glyphs } from "@audio-ui/icons";
import { GlyphIcon } from "@audio-ui/icons/react";
import { formatShortcut } from "@ui-sdk/core";
import {
  type ChangeEvent,
  type ReactNode,
  useCallback,
  useRef,
  useSyncExternalStore,
} from "react";
import { HistoryButtons } from "@/components/audio-ui/history-buttons";
import { selectProps } from "@/components/audio-ui/menu-select";
import { TransportBar } from "@/components/audio-ui/transport-bar";
import {
  Menubar,
  MenubarCheckboxItem,
  MenubarContent,
  MenubarGroup,
  MenubarItem,
  MenubarMenu,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarSeparator,
  MenubarShortcut,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
} from "@/components/ui/menubar";
import type { ArrangementSession } from "@/lib/arrangement-session";
import { SCORE_ACCEPT } from "@/lib/daw/scores";
import { keepSettings } from "@/lib/daw/settings";
import { type AppCommand, type Keymap, keysOf } from "@/lib/daw/shortcuts";
import type { Clips } from "@/lib/models/clips";
import type { Selection } from "@/lib/models/selection";

/** A glyph of the package in a menu item: the menus draw only the package's own. */
const glyph = (name: keyof typeof glyphs) => (
  <GlyphIcon className="size-4 shrink-0" glyph={glyphs[name]} />
);

/** The edits of the menu bar's Edit over what is selected, as their keys make them: clips, or the stretch of time selected. */
const CLIP_EDITS = [
  {
    icon: glyph("scissors"),
    label: "Cut",
    name: "cut",
    run: (clips: Clips) => clips.cut(),
  },
  {
    icon: glyph("copy"),
    label: "Copy",
    name: "copy",
    run: (clips: Clips) => clips.copy(),
  },
  {
    icon: glyph("clipboard"),
    label: "Paste",
    name: "paste",
    run: (clips: Clips) => clips.paste(undefined, { source: "mouse" }),
  },
  {
    icon: glyph("duplicate"),
    label: "Duplicate",
    name: "duplicate",
    run: (clips: Clips) => clips.duplicate(),
  },
  {
    icon: glyph("split"),
    label: "Split",
    name: "split",
    run: (clips: Clips) => clips.split(),
  },
  {
    icon: glyph("join"),
    label: "Join",
    name: "consolidate",
    run: (clips: Clips) => clips.consolidate(),
  },
  {
    icon: glyph("trash"),
    label: "Delete",
    name: "remove",
    run: (clips: Clips) => clips.remove(),
  },
] as const;

/** The grids the notes recorded start on (REC-009), in beats. */
const QUANTIZE_GRIDS = [
  { label: "None", value: "0" },
  { label: "1/4", value: "1" },
  { label: "1/8", value: "0.5" },
  { label: "1/16", value: "0.25" },
  { label: "1/32", value: "0.125" },
] as const;

/** How the notes played are recorded (REC-009): into the clips they are played over, and on a grid; kept for the next visit. */
function RecordItems({ recording }: Pick<ArrangementSession, "recording">) {
  const state = useSyncExternalStore(
    recording.subscribe,
    recording.get,
    recording.get
  );
  const overdub = useCallback(
    (on: boolean) => {
      recording.setOverdub(on, { source: "mouse" });
      keepSettings({ overdub: on });
    },
    [recording]
  );
  const quantize = useCallback(
    (value: unknown) => {
      const step = Number(value);
      recording.setQuantize(step, { source: "mouse" });
      keepSettings({ recordQuantize: step });
    },
    [recording]
  );
  return (
    <MenubarGroup>
      <MenubarCheckboxItem
        checked={state.overdub === true}
        onCheckedChange={overdub}
      >
        MIDI overdub
      </MenubarCheckboxItem>
      <MenubarSub>
        <MenubarSubTrigger>Record quantization</MenubarSubTrigger>
        <MenubarSubContent>
          <MenubarGroup>
            <MenubarRadioGroup
              onValueChange={quantize}
              value={String(state.quantize ?? 0)}
            >
              {QUANTIZE_GRIDS.map((grid) => (
                <MenubarRadioItem key={grid.value} value={grid.value}>
                  {grid.label}
                </MenubarRadioItem>
              ))}
            </MenubarRadioGroup>
          </MenubarGroup>
        </MenubarSubContent>
      </MenubarSub>
    </MenubarGroup>
  );
}

/** A command of the menu bar, with its icon and its keys: it runs as they do. */
function CommandItem({
  confirm,
  disabled,
  icon,
  keys,
  label,
  run,
}: {
  /** What a person must allow first, for an agent. */
  confirm?: string;
  disabled?: boolean;
  icon: ReactNode;
  keys?: string;
  label: string;
  run?: () => void;
}) {
  return (
    <MenubarItem
      data-agent-confirm={confirm}
      disabled={disabled || !run}
      {...selectProps(run ?? noop)}
    >
      {icon}
      {label}
      {keys ? (
        <MenubarShortcut>
          {formatShortcut(keys.split(" ")[0] ?? keys)}
        </MenubarShortcut>
      ) : null}
    </MenubarItem>
  );
}

const noop = () => undefined;

/** An edit of Edit, over each stretch selected as its keys make it. */
function EditItem({
  clips,
  edit,
  keys,
  selected,
}: {
  clips: Clips;
  edit: (typeof CLIP_EDITS)[number];
  keys: string;
  selected: Pick<Selection, "acrossStretches">;
}) {
  const run = useCallback(
    () => selected.acrossStretches(() => edit.run(clips)),
    [clips, edit, selected]
  );
  return (
    <CommandItem icon={edit.icon} keys={keys} label={edit.label} run={run} />
  );
}

/** The transport in the bar, its buttons the bar's height and flat, as the menus are: a cell each, its fields and its time apart. */
const TRANSPORT_CLASS =
  "h-full gap-0 [&>button]:h-full [&>button]:w-11 [&>button]:rounded-none [&>button]:border-0 [&>button:not([data-slot=transport-play])]:bg-transparent [&>button:not([data-slot=transport-play])]:hover:bg-muted [&>[data-slot=transport-position]]:w-auto [&>[data-slot=transport-position]]:min-w-fit [&>[data-slot=transport-position]]:shrink-0 [&>[data-slot=transport-position]]:px-3 [&_[data-slot=transport-extra]_[data-slot=input-group-addon]:first-child]:ps-3 [&>[data-slot=transport-time]]:hidden [&_[data-slot=transport-extra]]:h-full [&_[data-slot=transport-extra]]:self-stretch [&_[data-slot=input-group-addon]_span]:text-xs [&_[data-slot=input-group-addon]_span]:normal-case [&_[data-slot=input-group-addon]_span]:tracking-normal [&_[data-slot=transport-extra]]:border-x [&_[data-slot=transport-extra]>div]:h-full [&_[data-slot=transport-extra]>div>div]:h-full [&_[data-slot=number-input]]:h-full [&_[data-slot=number-input]]:rounded-none [&_[data-slot=number-input]]:border-0 [&_[data-slot=number-input]]:bg-transparent [&_[data-slot=number-input]]:shadow-none [&_[data-slot=number-input]]:hover:bg-muted";

/** A menu's name in the bar: the bar's height, flat, a tint once open. */
const TRIGGER_CLASS = "h-full rounded-none px-3";

/** Whether the transport plays or records, as the wordmark's mark shows it. */
function useActivity({ recording, transport }: ArrangementSession) {
  const playing = useSyncExternalStore(
    transport.subscribe,
    () => transport.state().playing,
    () => false
  );
  const recorded = useSyncExternalStore(
    recording.subscribe,
    () => recording.get().recording,
    () => false
  );
  if (recorded) {
    return "record";
  }
  return playing ? "play" : false;
}

/** The keys the transport's buttons say in their hints, the first each has. */
const transportKeysOf = ({ transport }: Keymap) => {
  const said = (keys: string) => keysOf(keys)[0] ?? "";
  return {
    "automation-arm": said(transport.automationArm),
    "count-in": said(transport.countIn),
    loop: said(transport.loop),
    metronome: said(transport.metronome),
    play: said(transport.play),
    record: said(transport.record),
    rewind: said(transport.start),
  };
};

/**
 * The workstation's one bar: the brand, the transport over the session's
 * models (play, the loop, the position, the tempo, recording and the
 * metronome), the history of its edits, and the menu bar after the brand:
 * File, Edit, Track, View and Help, each command with its keys. The main
 * volume is the mixer's.
 */
export function TopBar({
  commands,
  exporting = false,
  keymap,
  onExport,
  onExportProject,
  onImport,
  onImportProject,
  onNew,
  onOpen,
  onSave,
  onSaveAs,
  onSettings,
  onShortcuts,
  session,
}: {
  /** The workstation's commands its keys run (`useAppKeys`): the menus run the same. */
  commands: Partial<Record<AppCommand, () => void>>;
  /** Whether an export runs: another waits for it. */
  exporting?: boolean;
  /** The keys of every command, as the user has them. */
  keymap: Keymap;
  /** Opens the export's dialog. */
  onExport: () => void;
  /** Writes the project as a `.dawproject` file. */
  onExportProject: () => void;
  /** Lays the MIDI files and scores picked, as on the button that adds a track. */
  onImport: (files: File[]) => void;
  /** Opens the `.dawproject` file picked in this project's place. */
  onImportProject: (file: File) => void;
  onNew: () => void;
  /** Opens a project folder in this project's place: where the browser can open folders. */
  onOpen?: () => void;
  /** Writes the project to its folder, or asks for one. */
  onSave?: () => void;
  /** Writes the project to a folder the user picks. */
  onSaveAs?: () => void;
  /** Opens the settings. */
  onSettings: () => void;
  /** Opens the settings on the list of shortcuts. */
  onShortcuts: () => void;
  session: ArrangementSession;
}) {
  // The wordmark's mark shows what the DAW does: it records or plays.
  useSway(useActivity(session));
  const scores = useRef<HTMLInputElement>(null);
  const pickScores = useCallback(() => scores.current?.click(), []);
  const project = useRef<HTMLInputElement>(null);
  const pickProject = useCallback(() => project.current?.click(), []);
  const pickedProject = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const [file] = event.target.files ?? [];
      event.target.value = "";
      if (file) {
        onImportProject(file);
      }
    },
    [onImportProject]
  );
  const picked = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const files = [...(event.target.files ?? [])];
      // The same files picked again are a change too.
      event.target.value = "";
      if (files.length > 0) {
        onImport(files);
      }
    },
    [onImport]
  );
  const { clips, follow, history, selected } = session;
  const following = useSyncExternalStore(
    follow.subscribe,
    () => follow.get().on,
    () => false
  );
  const followed = useCallback(
    (on: boolean) => follow.set(on, { source: "pointer" }),
    [follow]
  );
  const undoable = useSyncExternalStore(
    history.subscribe,
    history.canUndo,
    () => false
  );
  const redoable = useSyncExternalStore(
    history.subscribe,
    history.canRedo,
    () => false
  );
  return (
    <header className="flex h-12 shrink-0 items-stretch border-b">
      {/* The wordmark marks the corner; the menus follow it. */}
      <span className="flex shrink-0 items-center border-e px-3">
        <Wordmark className="text-foreground text-xl" tag="daw" />
      </span>
      <Menubar
        aria-label="Menu"
        className="h-full shrink-0 gap-0 rounded-none border-0 border-e p-0"
      >
        <MenubarMenu>
          <MenubarTrigger className={TRIGGER_CLASS}>File</MenubarTrigger>
          <MenubarContent className="min-w-60">
            <MenubarGroup>
              <CommandItem
                confirm="Closes this project and opens an empty one in its place"
                icon={glyph("filePlus")}
                label="New project"
                run={onNew}
              />
            </MenubarGroup>
            {onOpen && onSave && onSaveAs ? (
              <>
                <MenubarSeparator />
                <MenubarGroup>
                  <CommandItem
                    icon={glyph("folderOpen")}
                    keys={keymap.app.open}
                    label="Open project…"
                    run={onOpen}
                  />
                  <CommandItem
                    icon={glyph("save")}
                    keys={keymap.app.save}
                    label="Save"
                    run={onSave}
                  />
                  <CommandItem
                    icon={glyph("saveAs")}
                    keys={keymap.app.saveAs}
                    label="Save as…"
                    run={onSaveAs}
                  />
                </MenubarGroup>
              </>
            ) : null}
            <MenubarSeparator />
            <MenubarGroup>
              <CommandItem
                icon={glyph("midi")}
                label="Import MIDI or MusicXML…"
                run={pickScores}
              />
              <CommandItem
                confirm="Closes this project and opens the file picked in its place"
                icon={glyph("download")}
                label="Import DAWproject…"
                run={pickProject}
              />
              <CommandItem
                disabled={exporting}
                icon={glyph("exportAudio")}
                keys={keymap.app.export}
                label="Export…"
                run={onExport}
              />
              <CommandItem
                icon={glyph("upload")}
                label="Export DAWproject…"
                run={onExportProject}
              />
            </MenubarGroup>
            <MenubarSeparator />
            <MenubarGroup>
              <CommandItem
                icon={glyph("slidersHorizontal")}
                keys={keymap.app.settings}
                label="Settings…"
                run={onSettings}
              />
            </MenubarGroup>
          </MenubarContent>
        </MenubarMenu>
        <MenubarMenu>
          <MenubarTrigger className={TRIGGER_CLASS}>Edit</MenubarTrigger>
          <MenubarContent className="min-w-56">
            <MenubarGroup>
              <CommandItem
                disabled={!undoable}
                icon={glyph("undo")}
                keys={keymap.history.undo}
                label="Undo"
                run={history.undo}
              />
              <CommandItem
                disabled={!redoable}
                icon={glyph("redo")}
                keys={keymap.history.redo}
                label="Redo"
                run={history.redo}
              />
            </MenubarGroup>
            <MenubarSeparator />
            <MenubarGroup>
              {CLIP_EDITS.map((edit) => (
                <EditItem
                  clips={clips}
                  edit={edit}
                  key={edit.name}
                  keys={keymap.clips[edit.name]}
                  selected={selected}
                />
              ))}
            </MenubarGroup>
            <MenubarSeparator />
            <MenubarGroup>
              <CommandItem
                icon={glyph("loop")}
                keys={keymap.app.loopSelection}
                label="Loop selection"
                run={commands.loopSelection}
              />
            </MenubarGroup>
            <MenubarSeparator />
            <RecordItems recording={session.recording} />
          </MenubarContent>
        </MenubarMenu>
        <MenubarMenu>
          <MenubarTrigger className={TRIGGER_CLASS}>Track</MenubarTrigger>
          <MenubarContent className="min-w-60">
            <MenubarGroup>
              <CommandItem
                icon={glyph("addAudioTrack")}
                keys={keymap.app.audioTrack}
                label="New audio track"
                run={commands.audioTrack}
              />
              <CommandItem
                icon={glyph("addMidiTrack")}
                keys={keymap.app.midiTrack}
                label="New MIDI track"
                run={commands.midiTrack}
              />
              <CommandItem
                icon={glyph("sequencer")}
                keys={keymap.app.sequencerTrack}
                label="New sequencer track"
                run={commands.sequencerTrack}
              />
              <CommandItem
                icon={glyph("send")}
                keys={keymap.app.returnTrack}
                label="New return track"
                run={commands.returnTrack}
              />
            </MenubarGroup>
          </MenubarContent>
        </MenubarMenu>
        <MenubarMenu>
          <MenubarTrigger className={TRIGGER_CLASS}>View</MenubarTrigger>
          <MenubarContent className="min-w-56">
            <MenubarGroup>
              <CommandItem
                icon={glyph("panelLeft")}
                keys={keymap.app.library}
                label="Library"
                run={commands.library}
              />
              <CommandItem
                icon={glyph("clip")}
                keys={keymap.app.clipView}
                label="Clip view"
                run={commands.clipView}
              />
              <CommandItem
                icon={glyph("rack")}
                keys={keymap.app.deviceView}
                label="Devices"
                run={commands.deviceView}
              />
              <CommandItem
                icon={glyph("faders")}
                keys={keymap.app.mixer}
                label="Mixer"
                run={commands.mixer}
              />
            </MenubarGroup>
            <MenubarSeparator />
            <MenubarGroup>
              <MenubarCheckboxItem
                checked={following}
                onCheckedChange={followed}
              >
                Follow
                {keymap.app.follow ? (
                  <MenubarShortcut>
                    {formatShortcut(keymap.app.follow.split(" ")[0] ?? "")}
                  </MenubarShortcut>
                ) : null}
              </MenubarCheckboxItem>
            </MenubarGroup>
          </MenubarContent>
        </MenubarMenu>
        <MenubarMenu>
          <MenubarTrigger className={TRIGGER_CLASS}>Help</MenubarTrigger>
          <MenubarContent className="min-w-56">
            <MenubarGroup>
              <CommandItem
                icon={glyph("keyboard")}
                label="Keyboard shortcuts"
                run={onShortcuts}
              />
            </MenubarGroup>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>
      <div className="flex min-w-0 flex-1 items-stretch" data-agent-hidden>
        <TransportBar
          automatable
          className={TRANSPORT_CLASS}
          countable
          meter={session.meter}
          metronomable
          punchable
          recording={session.recording}
          seekable={false}
          shortcuts={transportKeysOf(keymap)}
          transport={session.transport}
        />
      </div>
      <div className="flex shrink-0 items-stretch border-s [&>div]:gap-0 [&_[data-slot=button]]:min-w-11 [&_[data-slot=button]]:h-full [&_[data-slot=button]]:rounded-none [&_[data-slot=button]]:border-0 [&_[data-slot=button]]:bg-transparent [&_[data-slot=button]]:shadow-none [&_[data-slot=button]]:px-3 [&_[data-slot=button]]:hover:bg-muted [&_[data-slot=button-group]]:h-full">
        <HistoryButtons history={session.history} shortcuts={keymap.history} />
      </div>
      <input
        accept={SCORE_ACCEPT}
        aria-hidden="true"
        className="hidden"
        multiple
        onChange={picked}
        ref={scores}
        tabIndex={-1}
        type="file"
      />
      <input
        accept=".dawproject"
        aria-hidden="true"
        className="hidden"
        onChange={pickedProject}
        ref={project}
        tabIndex={-1}
        type="file"
      />
    </header>
  );
}
