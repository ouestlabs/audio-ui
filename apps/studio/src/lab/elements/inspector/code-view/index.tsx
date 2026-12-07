import { CodeBlock } from "@/components/code/code-block";
import { CopyButton } from "@/components/code/copy-button";
import { useLab } from "@/lab/context";
import { PaneHeader } from "@/lab/elements/inspector/shared/pane-header";

/** The component as an app would write it, with the settings that are on. */
export function CodeView() {
  const { meta, state } = useLab();
  const code = meta.experiment.code(state.settings);
  return (
    <>
      <PaneHeader title={`${meta.experiment.id}.tsx`}>
        <CopyButton label="Copy the component code" text={code} />
      </PaneHeader>
      <CodeBlock aria-label="Component code" code={code} lang="tsx" />
    </>
  );
}
