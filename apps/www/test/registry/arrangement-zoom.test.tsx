import { describe, expect, mock, test } from "bun:test";
import { render } from "@testing-library/react";
import { act, type ComponentProps } from "react";

// happy-dom counts a built-in element (button, svg) as not `:defined`, so ui-sdk's web parts wait for its definition, which happy-dom refuses: a browser never asks.
const { whenDefined } = customElements;
customElements.whenDefined = function whenBuiltIn(name: string) {
  return name.includes("-")
    ? whenDefined.call(this, name)
    : Promise.resolve(HTMLElement as CustomElementConstructor);
};

// The arrangement draws its menus' icons through the registry, which a test has no bundler for.
mock.module("@/components/icon-placeholder", () => ({
  IconPlaceholder: () => null,
}));
mock.module("@/lib/utils", () => ({
  cn: (...classes: unknown[]) => classes.filter(Boolean).join(" "),
}));

/** The icons rendered: each track's header has its own. */
let icons = 0;
const { GlyphIcon, ...glyphs } = await import("@audio-ui/icons/react");
mock.module("@audio-ui/icons/react", () => ({
  ...glyphs,
  GlyphIcon: (props: ComponentProps<typeof GlyphIcon>) => {
    icons += 1;
    return <GlyphIcon {...props} />;
  },
}));

const { Arrangement } = await import(
  "@/registry/bases/audio-ui/panels/arrangement"
);
const { createArrangementSession } = await import(
  "@/registry/lib/arrangement/arrangement-session"
);

/** How a lane draws a line every so many beats. */
const linesEvery = (beats: number) =>
  `calc(var(--timeline-unit) * ${beats}) 100%`;
const nothing = { start: () => Promise.reject(new Error("Nothing comes in.")) };

describe("an arrangement zoomed", () => {
  test("draws the grid of the new zoom with no render of its tracks", () => {
    const session = createArrangementSession({
      context: () => null,
      data: {
        clips: [
          { id: "beat", lane: "drums", length: 16, source: "beat", start: 0 },
          { id: "chords", lane: "keys", length: 8, source: "chords", start: 8 },
        ],
        length: 32,
        tracks: [
          { id: "drums", name: "Drums" },
          { id: "keys", kind: "midi", name: "Keys" },
        ],
      },
      input: nothing,
      notes: nothing,
    });
    const { axis } = session;
    axis.measure(640);
    axis.zoomTo(40);
    const { container } = render(<Arrangement session={session} />);
    const grids = () =>
      [
        ...container.querySelectorAll<HTMLElement>(
          '[data-slot="timeline-lane"][data-track]'
        ),
      ].map((lane) => lane.style.backgroundSize);
    expect(grids()).toEqual([linesEvery(1), linesEvery(1)]);
    expect(icons).toBeGreaterThan(0);
    icons = 0;
    act(() => axis.zoomTo(160));
    expect(grids()).toEqual([linesEvery(0.25), linesEvery(0.25)]);
    expect(icons).toBe(0);
  });
});
