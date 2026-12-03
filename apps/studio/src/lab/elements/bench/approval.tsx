import { type MouseEvent, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { useLab } from "@/lab/context";
import { cn } from "@/lib/utils";

/** The agent's question over the bench: the step it waits to run, and the person's answer. */
export function Approval() {
  const { actions, state } = useLab();
  const { pending } = state;
  const answer = useCallback(
    (event: MouseEvent, yes: boolean) => {
      // A double click answers once: its second press would answer the next question.
      if (pending !== null && event.detail <= 1) {
        actions.answer(pending.id, yes);
      }
    },
    [actions, pending]
  );
  const refuse = useCallback(
    (event: MouseEvent) => {
      answer(event, false);
    },
    [answer]
  );
  const allow = useCallback(
    (event: MouseEvent) => {
      answer(event, true);
    },
    [answer]
  );
  return (
    <div
      className={cn(
        "absolute inset-x-4 bottom-4 z-20 flex-wrap items-center justify-between gap-3 rounded-xl border bg-popover p-4 text-popover-foreground text-sm shadow-lg",
        pending === null ? "hidden" : "flex"
      )}
      data-agent-hidden
    >
      {pending === null ? null : (
        <>
          <p role="alert">
            The agent wants to run <code>{pending.step.action}</code> on{" "}
            <strong>{pending.step.label ?? pending.step.ref}</strong>
            {pending.step.args.length > 0 ? (
              <> with {JSON.stringify(pending.step.args)}</>
            ) : null}
            .
            {pending.step.confirm !== undefined &&
            pending.step.confirm !== "" ? (
              <> {pending.step.confirm}.</>
            ) : null}
          </p>
          <div className="flex gap-2">
            <Button onClick={refuse} variant="outline">
              Refuse
            </Button>
            <Button onClick={allow}>Allow</Button>
          </div>
        </>
      )}
    </div>
  );
}
