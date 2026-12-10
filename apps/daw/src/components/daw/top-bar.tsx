import { useSway, Wordmark } from "@audio-ui/brand/wordmark";
import { DotsThreeIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { formatShortcut } from "@ui-sdk/core";
import {
  type ChangeEvent,
  useCallback,
  useRef,
  useSyncExternalStore,
} from "react";
import { HistoryButtons } from "@/components/audio-ui/history-buttons";
import { selectProps } from "@/components/audio-ui/menu-select";
import { TransportBar } from "@/components/audio-ui/transport-bar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import type { ArrangementSession } from "@/lib/arrangement-session";
import { SCORE_ACCEPT } from "@/lib/daw/scores";
import { transportSwitchKeys } from "@/lib/models/arrangement/transport-keys";
import type { Parameter } from "@/lib/models/parameter";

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

/**
 * The workstation's one bar: the brand, the transport over the session's
 * models (play, the loop, the position, the tempo, recording, the metronome
 * and the main volume), the history of its edits, and the project's menu.
 */
export function TopBar({
  exporting = false,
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
  volume,
}: {
  /** Whether an export runs: another waits for it. */
  exporting?: boolean;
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
  /** The whole mix's volume, in dB. */
  volume: Parameter;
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
  return (
    <header className="flex h-12 shrink-0 items-center gap-3 border-b px-3">
      <Button
        className="w-fit shrink-0 pl-2"
        render={
          <Link
            aria-label="audio/ui daw, home"
            className="flex items-center"
            draggable={false}
            to="/"
          >
            <Wordmark className="text-foreground text-xl" tag="daw" />
          </Link>
        }
        variant="ghost"
      />
      <Separator orientation="vertical" />
      <div className="min-w-0 flex-1" data-agent-hidden>
        <TransportBar
          automatable
          countable
          meter={session.meter}
          metronomable
          punchable
          recording={session.recording}
          shortcuts={transportSwitchKeys}
          transport={session.transport}
          volume={volume}
        />
      </div>
      <HistoryButtons history={session.history} />
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              aria-label="More controls"
              className="text-muted-foreground"
              size="icon"
              variant="outline"
            />
          }
        >
          <DotsThreeIcon aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-48">
          <DropdownMenuGroup>
            <DropdownMenuItem
              data-agent-confirm="Closes this project and opens an empty one in its place"
              {...selectProps(onNew)}
            >
              New project
            </DropdownMenuItem>
          </DropdownMenuGroup>
          {onOpen && onSave && onSaveAs ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem {...selectProps(onOpen)}>
                  Open project…
                  <DropdownMenuShortcut>
                    {formatShortcut("mod+O")}
                  </DropdownMenuShortcut>
                </DropdownMenuItem>
                <DropdownMenuItem {...selectProps(onSave)}>
                  Save
                  <DropdownMenuShortcut>
                    {formatShortcut("mod+S")}
                  </DropdownMenuShortcut>
                </DropdownMenuItem>
                <DropdownMenuItem {...selectProps(onSaveAs)}>
                  Save as…
                  <DropdownMenuShortcut>
                    {formatShortcut("mod+shift+S")}
                  </DropdownMenuShortcut>
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem {...selectProps(pickScores)}>
              Import MIDI or MusicXML…
            </DropdownMenuItem>
            <DropdownMenuItem
              data-agent-confirm="Closes this project and opens the file picked in its place"
              {...selectProps(pickProject)}
            >
              Import DAWproject…
            </DropdownMenuItem>
            <DropdownMenuItem disabled={exporting} {...selectProps(onExport)}>
              Export…
              <DropdownMenuShortcut>
                {formatShortcut("mod+shift+R")}
              </DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem {...selectProps(onExportProject)}>
              Export DAWproject…
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem {...selectProps(onSettings)}>
              Settings…
              <DropdownMenuShortcut>
                {formatShortcut("mod+shift+,")}
              </DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem {...selectProps(onShortcuts)}>
              Keyboard shortcuts
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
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
