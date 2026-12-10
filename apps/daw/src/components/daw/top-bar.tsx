import { useSway, Wordmark } from "@audio-ui/brand/wordmark";
import { DotsThreeIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { formatShortcut } from "@ui-sdk/core";
import { useSyncExternalStore } from "react";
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
  onNew,
  onOpen,
  onSave,
  onSaveAs,
  session,
  volume,
}: {
  /** Whether an export runs: another waits for it. */
  exporting?: boolean;
  /** Opens the export's dialog. */
  onExport: () => void;
  onNew: () => void;
  /** Opens a project folder in this project's place: where the browser can open folders. */
  onOpen?: () => void;
  /** Writes the project to its folder, or asks for one. */
  onSave?: () => void;
  /** Writes the project to a folder the user picks. */
  onSaveAs?: () => void;
  session: ArrangementSession;
  /** The whole mix's volume, in dB. */
  volume: Parameter;
}) {
  // The wordmark's mark shows what the DAW does: it records or plays.
  useSway(useActivity(session));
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
            <DropdownMenuItem disabled={exporting} {...selectProps(onExport)}>
              Export…
              <DropdownMenuShortcut>
                {formatShortcut("mod+shift+R")}
              </DropdownMenuShortcut>
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
