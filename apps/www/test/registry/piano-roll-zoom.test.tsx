import { describe, expect, mock, test } from "bun:test";
import { render } from "@testing-library/react";
import { act, Profiler } from "react";

// The timeline draws its icons through the registry, which a test has no bundler for.
mock.module("@/components/icon-placeholder", () => ({
  IconPlaceholder: () => null,
}));
mock.module("@/lib/utils", () => ({
  cn: (...classes: unknown[]) => classes.filter(Boolean).join(" "),
}));

const { Timeline } = await import(
  "@/registry/bases/audio-ui/elements/timeline"
);
const Roll = await import("@/registry/bases/audio-ui/elements/piano-roll");
const { createSource } = await import("@/registry/primitives/primitive");

/** The commits the keys took part in. */
let renders = 0;
const onRender = () => {
  renders += 1;
};

describe("a piano roll over a timeline", () => {
  test("follows a zoom held outside with no render of its keys", () => {
    const zoom = createSource<number | null>(20);
    const { container } = render(
      <Timeline duration={16} zoomSource={zoom}>
        <Roll.PianoRoll maxPitch={72} minPitch={48}>
          <Profiler id="keys" onRender={onRender}>
            <Roll.PianoRollKeys />
          </Profiler>
          <Roll.PianoRollGrid />
        </Roll.PianoRoll>
      </Timeline>
    );
    const grid = container.querySelector('[data-slot="piano-roll-grid"]');
    expect(grid?.getAttribute("style")).toContain("--timeline-unit: 20px");
    renders = 0;
    act(() => zoom.set(40));
    expect(grid?.getAttribute("style")).toContain("--timeline-unit: 40px");
    expect(renders).toBe(0);
  });
});
