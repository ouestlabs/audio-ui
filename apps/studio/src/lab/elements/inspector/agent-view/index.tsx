import { CodeBlock } from "@/components/code/code-block";
import { CopyButton } from "@/components/code/copy-button";
import { Hint } from "@/components/hint";
import { Button } from "@/components/ui/button";
import { useLab } from "@/lab/context";
import { PaneHeader } from "@/lab/elements/inspector/shared/pane-header";

/** What the agent sees now: the snapshot of the bench, as it would read it. */
export function AgentView() {
  const { actions, state } = useLab();
  const json = JSON.stringify(state.snapshot, null, 2);
  return (
    <>
      <PaneHeader title="snapshot()">
        <CopyButton label="Copy the snapshot" text={json} />
        <Hint label="Take a new snapshot()">
          <Button onClick={actions.refresh} variant="ghost">
            Read again
          </Button>
        </Hint>
      </PaneHeader>
      <CodeBlock aria-label="Snapshot" code={json} lang="json" wrap />
    </>
  );
}
