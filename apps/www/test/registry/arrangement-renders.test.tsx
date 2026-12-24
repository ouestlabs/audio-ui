import { describe, expect, mock, test } from "bun:test";
import { render } from "@testing-library/react";
import { act, type ComponentProps } from "react";
import { key, pointer } from "../primitives/helpers.ts";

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

/** The clips rendered, by their ids. */
const drawn = new Set<string>();
const { TimelineClip, ...timeline } = await import(
  "@/registry/bases/audio-ui/elements/timeline"
);
mock.module("@/registry/bases/audio-ui/elements/timeline", () => ({
  ...timeline,
  TimelineClip: (props: ComponentProps<typeof TimelineClip>) => {
    drawn.add(String(props.clip));
    return <TimelineClip {...props} />;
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

/** An arrangement of two tracks and three clips, at 40 px a beat. */
function arranged() {
  const session = createArrangementSession({
    context: () => null,
    data: {
      clips: [
        { id: "beat", lane: "drums", length: 8, source: "beat", start: 0 },
        { id: "fill", lane: "drums", length: 4, source: "fill", start: 16 },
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
  return { axis, ...render(<Arrangement session={session} />) };
}

describe("an arrangement zoomed", () => {
  test("draws the grid of the new zoom with no render of its tracks", () => {
    const { axis, container } = arranged();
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

describe("a clip of an arrangement", () => {
  test("pressed renders none, and moved renders alone", async () => {
    const { container } = arranged();
    const clip = (id: string) =>
      container.querySelector(`[data-clip-content="${id}"]`)
        ?.parentElement as HTMLElement;
    /** The clips rendered for what `run` does to the one named. */
    const rendersFor = async (id: string, run: (clip: HTMLElement) => void) => {
      drawn.clear();
      await act(async () => run(clip(id)));
      return [...drawn].sort();
    };
    const press = (el: HTMLElement) => {
      const title = el.querySelector(
        '[data-slot="timeline-clip-title"]'
      ) as HTMLElement;
      pointer(title, "pointerdown", { pointerId: 1 });
      pointer(title, "pointerup", { pointerId: 1 });
    };
    icons = 0;
    const selected = () =>
      ["beat", "chords", "fill"].filter((id) =>
        clip(id).hasAttribute("data-selected")
      );
    expect(await rendersFor("beat", press)).toEqual([]);
    expect(selected()).toEqual(["beat"]);
    expect(await rendersFor("chords", press)).toEqual([]);
    expect(selected()).toEqual(["chords"]);
    expect(await rendersFor("fill", press)).toEqual([]);
    expect(selected()).toEqual(["fill"]);
    // No track's header with them: a press renders no row.
    expect(icons).toBe(0);
    const start = () =>
      clip("fill").style.getPropertyValue("--timeline-offset");
    expect(start()).toBe("16");
    expect(
      await rendersFor("fill", (el) => {
        key(el.querySelector("input") as HTMLInputElement, "ArrowRight");
      })
    ).toEqual(["fill"]);
    expect(start()).toBe("17");
  });
});
