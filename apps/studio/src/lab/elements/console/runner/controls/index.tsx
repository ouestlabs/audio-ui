import { ExamplePicker } from "@/lab/elements/console/runner/controls/example-picker";
import { ModeSwitch } from "@/lab/elements/console/runner/controls/mode-switch";
import { RunButton } from "@/lab/elements/console/runner/controls/run-button";

/** The console's bar: the method, the examples, and Run. */
export function Controls() {
  return (
    <div className="flex shrink-0 items-center gap-3 border-t px-3 py-1.5">
      <ModeSwitch />
      <div className="flex min-w-0 flex-1">
        <ExamplePicker />
      </div>
      <RunButton />
    </div>
  );
}
