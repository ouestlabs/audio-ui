import { useCallback } from "react";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@/components/ui/segmented-control";
import { useRunner } from "@/lab/elements/console/runner/context";
import { isMode } from "@/lab/lib/search";

/** Which bridge method the console runs: `act()` or `query()`. */
export function ModeSwitch() {
  const { actions, state } = useRunner();
  const { setMode } = actions;
  const choose = useCallback(
    (value: unknown) => {
      if (isMode(value)) {
        setMode(value);
      }
    },
    [setMode]
  );
  return (
    <SegmentedControl
      aria-label="Bridge method"
      className="shrink-0"
      onValueChange={choose}
      value={state.mode}
    >
      <SegmentedControlIndicator />
      <SegmentedControlItem className="font-mono" value="act">
        act()
      </SegmentedControlItem>
      <SegmentedControlItem className="font-mono" value="query">
        query()
      </SegmentedControlItem>
    </SegmentedControl>
  );
}
