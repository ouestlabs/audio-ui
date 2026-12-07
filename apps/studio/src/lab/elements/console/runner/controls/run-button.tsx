import { PlayIcon } from "@phosphor-icons/react";
import { useShortcut } from "@ui-sdk/react/shortcuts";
import { useCallback, useRef } from "react";
import { Hint } from "@/components/hint";
import { Button } from "@/components/ui/button";
import { useRunner } from "@/lab/elements/console/runner/context";

/** Runs what the editor holds, from its button or `mod+enter`. */
export function RunButton() {
  const { actions, state } = useRunner();
  const button = useRef<HTMLButtonElement>(null);
  const { run } = actions;
  const { mode, source } = state;

  const press = useCallback(() => {
    button.current?.click();
  }, []);
  useShortcut("mod+enter", press, { description: "Run the console input" });

  const start = useCallback(async () => {
    await run(mode, source);
  }, [run, mode, source]);

  return (
    <Hint
      label={mode === "act" ? "Run the steps" : "Run the query"}
      shortcut="mod+enter"
    >
      <Button
        disabled={state.running}
        focusableWhenDisabled
        onClick={start}
        ref={button}
      >
        <PlayIcon aria-hidden data-icon="inline-start" weight="fill" />
        Run
      </Button>
    </Hint>
  );
}
