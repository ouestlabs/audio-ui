import {
  ArrowUUpLeftIcon,
  ArrowUUpRightIcon,
  ClockCounterClockwiseIcon,
  type Icon,
} from "@phosphor-icons/react";
import { useCallback, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import type { ModelHistory } from "@/models/history";
import type { Source } from "@/models/model";

/** A button's name, and its glyph alone where the row around it, `@container/bar`, is narrow. */
function Named({ glyph: Glyph, name }: { glyph: Icon; name: string }) {
  return (
    <>
      <Glyph aria-hidden="true" className="hidden size-4 @max-2xl/bar:block" />
      <span className="@max-2xl/bar:sr-only">{name}</span>
    </>
  );
}

/** Undo, redo, and taking back what the agent did: buttons a person and the agent can both press. */
export function HistoryButtons({ history }: { history: ModelHistory }) {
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
  const undo = useCallback(
    (_: unknown, { source }: { source: Source }) => history.undo(source),
    [history]
  );
  const redo = useCallback(
    (_: unknown, { source }: { source: Source }) => history.redo(source),
    [history]
  );
  const revert = useCallback(
    (_: unknown, { source }: { source: Source }) =>
      history.undoSource("agent", source),
    [history]
  );
  return (
    <div className="flex shrink-0 gap-2 @max-2xl/bar:gap-1">
      <Button disabled={!canUndo} onClick={undo} size="sm" variant="outline">
        <Named glyph={ArrowUUpLeftIcon} name="Undo" />
      </Button>
      <Button disabled={!canRedo} onClick={redo} size="sm" variant="outline">
        <Named glyph={ArrowUUpRightIcon} name="Redo" />
      </Button>
      <Button
        disabled={!fromAgent}
        onClick={revert}
        size="sm"
        variant="outline"
      >
        <Named glyph={ClockCounterClockwiseIcon} name="Revert the agent" />
      </Button>
    </div>
  );
}
