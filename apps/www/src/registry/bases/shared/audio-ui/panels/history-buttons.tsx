import { formatShortcut } from "@ui-sdk/core";
import {
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { selectProps } from "@/components/audio-ui/menu-select";
import { IconPlaceholder } from "@/components/icon-placeholder";
import { Button } from "@/components/ui/button";
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuShortcut,
} from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  bindHistoryKeys,
  historyShortcuts,
  type ModelHistory,
} from "@/models/history";
import type { Source } from "@/models/model";

/** As wide as it is tall, as an icon button, while its glyph is alone: as tall as the bar's fields and toggles. */
const SQUARE_CLASS = "@max-2xl/bar:size-8 @max-2xl/bar:px-0";

/** A press by the keys reports `keyboard`, one by the pointer `mouse`. */
const sourceOf = (event: { detail?: number }): Source =>
  event.detail === 0 ? "keyboard" : "mouse";

/** What the history can do now: undo, redo, and take back what the agent did. */
function useHistoryState(history: ModelHistory) {
  const canUndo = useSyncExternalStore(
    history.subscribe,
    history.canUndo,
    history.canUndo
  );
  const canRedo = useSyncExternalStore(
    history.subscribe,
    history.canRedo,
    history.canRedo
  );
  const fromAgent = useSyncExternalStore(
    history.subscribe,
    () =>
      history
        .entries()
        .some((entry) => entry.source === "agent" && !entry.reverted),
    () => false
  );
  return { canRedo, canUndo, fromAgent };
}

/** A button's name, and its glyph alone where the row around it, `@container/bar`, is narrow. */
function Named({ glyph, name }: { glyph: ReactNode; name: string }) {
  return (
    <>
      <span className="hidden @max-2xl/bar:contents">{glyph}</span>
      <span className="@max-2xl/bar:sr-only">{name}</span>
    </>
  );
}

/** A button's hint: its name and its key. */
function Hint({
  children,
  label,
  shortcut,
}: {
  children: ReactElement;
  label: string;
  shortcut: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent>
        {label}
        <Kbd>{formatShortcut(shortcut.split(" ")[0] ?? shortcut)}</Kbd>
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * Undo, redo, and taking back what the agent did, over a model history:
 * buttons a person and the agent can both press, undo and redo by their keys
 * anywhere on the page too (`historyShortcuts`). Undo and redo are their
 * glyph alone, their hint saying their name and key.
 */
export function HistoryButtons({
  history,
  revertable = true,
}: {
  history: ModelHistory;
  /** Shows Revert the agent, after redo: what the agent did, taken back at once. */
  revertable?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const { canRedo, canUndo, fromAgent } = useHistoryState(history);
  useEffect(() => {
    const element = root.current;
    return element ? bindHistoryKeys(element, history) : undefined;
  }, [history]);
  const undo = useCallback(
    (event: MouseEvent) => history.undo(sourceOf(event)),
    [history]
  );
  const redo = useCallback(
    (event: MouseEvent) => history.redo(sourceOf(event)),
    [history]
  );
  const revert = useCallback(
    (event: MouseEvent) => history.undoSource("agent", sourceOf(event)),
    [history]
  );
  return (
    <div className="flex shrink-0 gap-2 @max-2xl/bar:gap-1" ref={root}>
      <Hint label="Undo" shortcut={historyShortcuts.undo}>
        <Button
          aria-label="Undo"
          disabled={!canUndo}
          focusableWhenDisabled
          onClick={undo}
          size="icon"
          variant="outline"
        >
          <IconPlaceholder
            aria-hidden="true"
            className="size-4"
            hugeicons="Undo02Icon"
            lucide="Undo2Icon"
            phosphor="ArrowUUpLeftIcon"
            remixicon="RiArrowGoBackLine"
            tabler="IconArrowBackUp"
          />
        </Button>
      </Hint>
      <Hint label="Redo" shortcut={historyShortcuts.redo}>
        <Button
          aria-label="Redo"
          disabled={!canRedo}
          focusableWhenDisabled
          onClick={redo}
          size="icon"
          variant="outline"
        >
          <IconPlaceholder
            aria-hidden="true"
            className="size-4"
            hugeicons="Redo02Icon"
            lucide="Redo2Icon"
            phosphor="ArrowUUpRightIcon"
            remixicon="RiArrowGoForwardLine"
            tabler="IconArrowForwardUp"
          />
        </Button>
      </Hint>
      {revertable ? (
        <Button
          className={SQUARE_CLASS}
          disabled={!fromAgent}
          onClick={revert}
          variant="outline"
        >
          <Named
            glyph={
              <IconPlaceholder
                aria-hidden="true"
                className="size-4"
                hugeicons="HistoryIcon"
                lucide="HistoryIcon"
                phosphor="ClockCounterClockwiseIcon"
                remixicon="RiHistoryLine"
                tabler="IconHistory"
              />
            }
            name="Revert the agent"
          />
        </Button>
      ) : null}
    </div>
  );
}

/**
 * Undo, redo, and taking back what the agent did, as items of a menu: what
 * `HistoryButtons` holds, for a bar that folds them into its ⋯. Their keys
 * stay the buttons', which a folded bar keeps mounted for them.
 */
export function HistoryMenuItems({
  history,
  revertable = true,
}: {
  history: ModelHistory;
  /** Shows Revert the agent, after redo. */
  revertable?: boolean;
}) {
  const { canRedo, canUndo, fromAgent } = useHistoryState(history);
  const undo = useCallback(
    (event: Event) => history.undo(sourceOf(event as UIEvent)),
    [history]
  );
  const redo = useCallback(
    (event: Event) => history.redo(sourceOf(event as UIEvent)),
    [history]
  );
  const revert = useCallback(
    (event: Event) => history.undoSource("agent", sourceOf(event as UIEvent)),
    [history]
  );
  return (
    <DropdownMenuGroup>
      <DropdownMenuItem disabled={!canUndo} {...selectProps(undo)}>
        <IconPlaceholder
          aria-hidden="true"
          className="size-4"
          hugeicons="Undo02Icon"
          lucide="Undo2Icon"
          phosphor="ArrowUUpLeftIcon"
          remixicon="RiArrowGoBackLine"
          tabler="IconArrowBackUp"
        />
        Undo
        <DropdownMenuShortcut>
          {formatShortcut(historyShortcuts.undo.split(" ")[0] ?? "")}
        </DropdownMenuShortcut>
      </DropdownMenuItem>
      <DropdownMenuItem disabled={!canRedo} {...selectProps(redo)}>
        <IconPlaceholder
          aria-hidden="true"
          className="size-4"
          hugeicons="Redo02Icon"
          lucide="Redo2Icon"
          phosphor="ArrowUUpRightIcon"
          remixicon="RiArrowGoForwardLine"
          tabler="IconArrowForwardUp"
        />
        Redo
        <DropdownMenuShortcut>
          {formatShortcut(historyShortcuts.redo.split(" ")[0] ?? "")}
        </DropdownMenuShortcut>
      </DropdownMenuItem>
      {revertable ? (
        <DropdownMenuItem disabled={!fromAgent} {...selectProps(revert)}>
          <IconPlaceholder
            aria-hidden="true"
            className="size-4"
            hugeicons="HistoryIcon"
            lucide="HistoryIcon"
            phosphor="ClockCounterClockwiseIcon"
            remixicon="RiHistoryLine"
            tabler="IconHistory"
          />
          Revert the agent
        </DropdownMenuItem>
      ) : null}
    </DropdownMenuGroup>
  );
}
