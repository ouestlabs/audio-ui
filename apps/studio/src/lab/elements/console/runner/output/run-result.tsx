import { CodeBlock } from "@/components/code/code-block";
import { useRunner } from "@/lab/elements/console/runner/context";

function Status() {
  const { running, shown: run } = useRunner().state;
  if (running) {
    return <p className="text-muted-foreground">Running…</p>;
  }
  if (run === null) {
    return <p className="text-muted-foreground">No run yet</p>;
  }
  return (
    <>
      <p
        className="font-semibold text-destructive data-ok:text-foreground"
        data-ok={run.ok ? "" : undefined}
      >
        {run.ok ? "ok" : "failed"}
      </p>
      <p className="text-muted-foreground tabular-nums">
        {run.mode} · {run.count} · {run.duration} ms
      </p>
      {run.error === undefined || run.error === "" ? null : (
        <p className="w-full text-destructive">{run.error}</p>
      )}
    </>
  );
}

/** The run shown: whether it worked, how long it took, and what the agent got back. */
export function RunResult() {
  const { shown } = useRunner().state;
  return (
    <>
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 border-t px-3 py-1.5 font-mono text-xs">
        <Status />
      </div>
      {shown === null ? (
        <p className="p-3 font-mono text-xs">
          Run a step or a query to see what the agent gets back.
        </p>
      ) : (
        <CodeBlock
          aria-label="Result"
          code={JSON.stringify(shown.result, null, 2)}
          lang="json"
          wrap
        />
      )}
    </>
  );
}
