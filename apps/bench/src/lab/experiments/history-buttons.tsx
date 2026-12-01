import { useCallback, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import type { ModelHistory } from "@/models/history";
import type { Source } from "@/models/model";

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
    <div className="flex gap-2">
      <Button disabled={!canUndo} onClick={undo} size="sm" variant="outline">
        Undo
      </Button>
      <Button disabled={!canRedo} onClick={redo} size="sm" variant="outline">
        Redo
      </Button>
      <Button
        disabled={!fromAgent}
        onClick={revert}
        size="sm"
        variant="outline"
      >
        Revert the agent
      </Button>
    </div>
  );
}
