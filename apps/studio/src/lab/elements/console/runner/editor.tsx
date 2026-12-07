import { useCallback } from "react";
import { CodeEditor } from "@/components/code/code-editor";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { useRunner } from "@/lab/elements/console/runner/context";

/** What the console sends: the steps for `act()` or the input of `query()`, as JSON, with what is wrong with it. */
export function Editor() {
  const { actions, state } = useRunner();
  const { setSource } = actions;
  const change = useCallback(
    (text: string) => {
      setSource(text);
    },
    [setSource]
  );
  return (
    <Field className="h-full gap-0" invalid={state.problem !== ""}>
      <FieldLabel className="sr-only">
        {state.mode === "act" ? "Steps for act()" : "Input for query()"}
      </FieldLabel>
      <CodeEditor lang="json" onValueChange={change} value={state.source} />
      {state.problem === "" ? null : (
        <FieldError className="border-t px-3 py-1.5">
          {state.problem}
        </FieldError>
      )}
    </Field>
  );
}
