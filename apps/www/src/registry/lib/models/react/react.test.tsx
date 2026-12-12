import { describe, expect, it } from "bun:test";
import { act, render } from "@testing-library/react";
import { createTimeAxis } from "../axis";
import { useTimeAxis } from ".";

describe("a time axis in a React view", () => {
  it("renders the view when what it draws changes, not at each step of a zoom", () => {
    const axis = createTimeAxis({ duration: 32 });
    axis.measure(800);
    let renders = 0;
    let seen: ReturnType<typeof useTimeAxis> | undefined;
    function View() {
      renders += 1;
      seen = useTimeAxis(axis);
      return null;
    }
    render(<View />);
    let still = 0;
    let moved = 0;
    for (let zoom = 26; zoom < 300; zoom *= 1.05) {
      const before = { ...axis.state(), renders };
      act(() => axis.zoomTo(zoom));
      const after = axis.state();
      const drawn =
        after.grid !== before.grid ||
        after.lines !== before.lines ||
        after.marks.length !== before.marks.length;
      expect(renders > before.renders).toBe(drawn);
      expect(seen?.state.lines).toBe(after.lines);
      expect(seen?.timeline.zoomSource.getSnapshot()).toBe(after.zoom);
      if (drawn) {
        moved += 1;
      } else {
        still += 1;
      }
    }
    expect(still).toBeGreaterThan(moved);
    expect(moved).toBeGreaterThan(0);
  });

  it("renders the view when a drag stops snapping, the grid unchanged", () => {
    const axis = createTimeAxis({ duration: 32 });
    axis.measure(800);
    let renders = 0;
    function View() {
      renders += 1;
      useTimeAxis(axis);
      return null;
    }
    render(<View />);
    const before = renders;
    act(() => axis.gridTo({ snap: false }));
    expect(renders).toBe(before + 1);
  });
});
