import { ArrowClockwiseIcon } from "@phosphor-icons/react";
import { useCallback } from "react";
import { z } from "zod";
import { Hint } from "@/components/hint";
import { Button } from "@/components/ui/button";
import { useRunner } from "@/lab/elements/console/runner/context";
import type { Run } from "@/lab/elements/console/shared/runs";

const stepsSchema = z.array(
  z.object({
    action: z.string().optional(),
    args: z.array(z.unknown()).optional(),
    ref: z.string().optional(),
  })
);

/** A run in one line: its steps as calls, or its query as JSON. */
function describe({ mode, source }: Run) {
  let value: unknown;
  try {
    value = JSON.parse(source);
  } catch {
    return source;
  }
  const steps = stepsSchema.safeParse(value);
  if (mode === "query" || !steps.success) {
    return JSON.stringify(value);
  }
  return steps.data
    .map(
      (step) =>
        `${step.ref}.${step.action}(${JSON.stringify(step.args ?? []).slice(1, -1)})`
    )
    .join(" → ");
}

function Past({ run }: { run: Run }) {
  const { actions, state } = useRunner();
  const { open, replay } = actions;
  const text = describe(run);
  const time = new Date(run.at).toLocaleTimeString();
  const show = useCallback(() => {
    open(run);
  }, [open, run]);
  const again = useCallback(async () => {
    await replay(run);
  }, [replay, run]);
  return (
    <li className="flex items-center gap-1 border-t pe-1 first:border-t-0">
      <Button
        aria-current={run.id === state.shown?.id ? "true" : undefined}
        className="h-auto min-w-0 flex-1 justify-start gap-2 rounded-none px-3 py-1.5 font-mono text-xs aria-current:bg-muted"
        onClick={show}
        variant="ghost"
      >
        <span className="shrink-0 text-muted-foreground">{time}</span>
        <span
          className="w-12 shrink-0 text-start font-semibold text-destructive data-ok:text-foreground"
          data-ok={run.ok ? "" : undefined}
        >
          {run.ok ? "ok" : "failed"}
        </span>
        <span className="w-10 shrink-0 text-start text-muted-foreground">
          {run.mode}
        </span>
        <span className="truncate">{text}</span>
      </Button>
      <Hint label="Run it again">
        <Button
          aria-disabled={state.running ? "true" : undefined}
          aria-label={`Replay ${text} from ${time}`}
          className="aria-disabled:opacity-50"
          onClick={again}
          size="icon"
          variant="ghost"
        >
          <ArrowClockwiseIcon aria-hidden />
        </Button>
      </Hint>
    </li>
  );
}

/** The experiment's past runs, newest first: open one to read its result, or run it again. */
export function History() {
  const { runs } = useRunner().state;
  if (runs.length === 0) {
    return (
      <p className="p-3 text-muted-foreground text-xs">
        Runs you make are listed here.
      </p>
    );
  }
  return (
    <ol className="flex flex-col font-mono text-xs">
      {runs.map((run) => (
        <Past key={run.id} run={run} />
      ))}
    </ol>
  );
}
