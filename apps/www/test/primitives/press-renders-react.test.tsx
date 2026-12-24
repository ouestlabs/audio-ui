import { describe, expect, test } from "bun:test";
import {
  act,
  memo,
  Profiler,
  type ReactNode,
  useCallback,
  useState,
} from "react";
import { createRoot } from "react-dom/client";
import { Pad } from "@/registry/primitives/pad/react/index.tsx";
import { Piano } from "@/registry/primitives/piano/react/index.tsx";
import type { Note } from "@/registry/primitives/piano-roll/edits.ts";
import { PianoRoll } from "@/registry/primitives/piano-roll/react/index.tsx";
import { Plot } from "@/registry/primitives/plot/react/index.tsx";
import { createSource } from "@/registry/primitives/primitive.ts";
import { Sequencer } from "@/registry/primitives/sequencer/react/index.tsx";
import { Timeline } from "@/registry/primitives/timeline/react/index.tsx";
import { mockRect, pointer, range } from "./helpers.ts";

/**
 * The commits each part took part in, by name, through a Profiler around it:
 * a part rendered again by a context counts as well as one whose state
 * changed, which a className function would miss.
 */
const renders = new Map<string, number>();
const onRender = (id: string) => {
  renders.set(id, (renders.get(id) ?? 0) + 1);
};
const counted = (name: string, node: ReactNode) => (
  <Profiler id={name} key={name} onRender={onRender}>
    {node}
  </Profiler>
);
const rendered = () => [...renders.keys()].sort();

/** The parts whose value was read, to say it or to compare it: a part that renders nothing for a change still costs what it read to know it. */
const read = new Set<string>();
const says = (name: string) => (value: number) => {
  read.add(name);
  return String(value);
};

/** A row's cells and their velocity bars, drawn again only when the row changes, as the styled sequencer draws them: what renders one then is its own state. */
const RowCells = memo(function CellsOfRow({
  row,
  steps,
}: {
  row: number;
  steps: number;
}) {
  return range(steps).map((step) => [
    counted(`${row}:${step}`, <Sequencer.Cell row={row} step={step} />),
    counted(`bar ${row}:${step}`, <Sequencer.Velocity row={row} step={step} />),
  ]);
});

const EMPTY = [
  [false, false, false, false],
  [false, false, false, false],
];

/** A sequencer whose pattern and velocities the app holds, built anew at each change as the models hand them. */
function HeldSequencer() {
  const [value, setValue] = useState<boolean[][]>(EMPTY);
  const [levels, setLevels] = useState(EMPTY.map((row) => row.map(() => 0.8)));
  const change = useCallback(
    (next: readonly (readonly boolean[])[]) =>
      setValue(next.map((row) => [...row])),
    []
  );
  return (
    <Sequencer.Root
      onValueChange={change}
      onVelocityChange={setLevels}
      value={value}
      velocities={levels.map((row) => [...row])}
    >
      {({ rows, steps }) =>
        range(rows).map((row) => (
          <Sequencer.Row index={row} key={row}>
            <RowCells row={row} steps={steps} />
          </Sequencer.Row>
        ))
      }
    </Sequencer.Root>
  );
}

const diagonal = (x: number) => x;
const readPoint = ({ x, y }: { x: number; y: number }) => `${x}, ${y}`;

/** The parts of a plot that a handle's move leaves as they are, made once: what renders one then is its own state. */
const STILL = [
  counted("grid", <Plot.Grid />),
  counted("band", <Plot.Band axis="y" from={10} to={20} />),
  counted("curve", <Plot.Curve fn={diagonal} />),
  counted("trace", <Plot.Trace source={createSource(new Float32Array(8))} />),
  counted("dot", <Plot.Dot value={{ x: 10, y: 10 }} />),
  counted(
    "cursor",
    <Plot.Cursor>
      <Plot.CursorReadout format={readPoint} />
    </Plot.Cursor>
  ),
];

/** A handle at `x` and `y`, drawn again only when they change. */
const HeldHandle = memo(function HandleAt({
  handle,
  x,
  y,
}: {
  handle: string;
  x: number;
  y: number;
}) {
  return counted(
    handle,
    <Plot.Handle aria-label={handle} handle={handle} value={{ x, y }} />
  );
});

/** A plot over 0 to 100 on both axes, whose handles the app holds. */
function HeldPlot() {
  const [held, setHeld] = useState([
    { handle: "a", x: 20, y: 80 },
    { handle: "b", x: 70, y: 30 },
  ]);
  const change = useCallback(
    (point: { x: number; y: number }, { handle }: { handle: string }) =>
      setHeld((all) =>
        all.map((one) => (one.handle === handle ? { handle, ...point } : one))
      ),
    []
  );
  return counted(
    "plot",
    <Plot.Root maxX={100} maxY={100} minX={0} minY={0} onValueChange={change}>
      {STILL}
      {held.map((one) => (
        <HeldHandle key={one.handle} {...one} />
      ))}
    </Plot.Root>
  );
}

const drawNote = (note: Note) =>
  counted(
    `note ${note.id}`,
    <PianoRoll.Note note={note}>
      <PianoRoll.NoteHandle edge="start" note={note} />
      <PianoRoll.NoteHandle edge="end" note={note} />
    </PianoRoll.Note>
  );
const drawBar = (note: Note) =>
  counted(
    `bar ${note.id}`,
    <PianoRoll.Velocity aria-label={`Velocity ${note.id}`} note={note} />
  );
const drawRow = (pitch: number) =>
  counted(`row ${pitch}`, <PianoRoll.Row pitch={pitch} />);

/** What a roll holds, made once: what renders a part then is its own state. */
const ROLL = [
  counted(
    "grid",
    <PianoRoll.Grid>
      <PianoRoll.Rows>{drawRow}</PianoRoll.Rows>
      <PianoRoll.Notes>{drawNote}</PianoRoll.Notes>
      {counted("marquee", <PianoRoll.Marquee />)}
    </PianoRoll.Grid>
  ),
  counted(
    "lane",
    <PianoRoll.VelocityLane>
      <PianoRoll.Notes>{drawBar}</PianoRoll.Notes>
    </PianoRoll.VelocityLane>
  ),
];

/** A roll 100 units long over four pitches, whose notes and selection the app holds. */
function HeldRoll() {
  const [notes, setNotes] = useState<readonly Note[]>([
    { id: "a", length: 20, pitch: 61, start: 10 },
    { id: "b", length: 10, pitch: 63, start: 50 },
    { id: "c", length: 10, pitch: 60, start: 80 },
  ]);
  const [selection, setSelection] = useState<readonly (number | string)[]>([]);
  return (
    <PianoRoll.Root
      duration={100}
      maxPitch={63}
      minPitch={60}
      onSelectionChange={setSelection}
      onValueChange={setNotes}
      selection={[...selection]}
      snapStep={1}
      value={notes}
    >
      {ROLL}
    </PianoRoll.Root>
  );
}

const clipAt = (name: string, start: number) =>
  counted(
    `clip ${name}`,
    <Timeline.Clip
      aria-label={name}
      clip={name}
      defaultValue={{ fadeIn: 0, fadeOut: 0, length: 4, offset: 0, start }}
      getAriaValueText={says(`clip ${name}`)}
    >
      <Timeline.ClipHeader clip={name}>{name}</Timeline.ClipHeader>
      <Timeline.ClipFade clip={name} edge="in" />
      <Timeline.ClipHandle clip={name} edge="end" />
    </Timeline.Clip>
  );

/** What a timeline holds, made once: what renders a part then is its own state. */
const ARRANGED = [
  counted("scrollbar", <Timeline.Scrollbar aria-label="Scroll" />),
  <Timeline.Viewport key="viewport">
    {counted("ruler", <Timeline.Ruler getAriaValueText={says("ruler")} />)}
    <Timeline.Track track="drums">
      {counted(
        "header",
        <Timeline.TrackHeader>
          <Timeline.TrackResizeHandle track="drums" />
        </Timeline.TrackHeader>
      )}
      <Timeline.Lane>
        {clipAt("a", 0)}
        {clipAt("b", 8)}
        {counted(
          "region",
          <Timeline.Region
            aria-label="Loop"
            defaultValue={[20, 24]}
            getAriaValueText={says("region")}
            region="loop"
          />
        )}
      </Timeline.Lane>
    </Timeline.Track>
    {counted("playhead", <Timeline.Playhead />)}
  </Timeline.Viewport>,
];

/** The keys of a piano, made once. */
const KEYS = [60, 61, 62, 63].map((pitch) =>
  counted(
    String(pitch),
    <Piano.Key pitch={pitch}>
      <Piano.Label />
    </Piano.Key>
  )
);

async function mount(node: ReactNode) {
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  await act(() => {
    root.render(node);
  });
  return {
    container,
    render: (next: ReactNode) => act(() => root.render(next)),
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

/** A press of the primary button on `el`, and its release. */
async function press(el: Element) {
  await act(() => pointer(el, "pointerdown", { pointerId: 1 }));
  await act(() => pointer(el, "pointerup", { pointerId: 1 }));
}

/** The cell at `row` and `step`, and its velocity bar. */
function partsAt(container: HTMLElement, row: number, step: number) {
  const cell = container.querySelector(
    `[data-row="${row}"][data-step="${step}"]`
  );
  const bar = container.querySelectorAll('[data-slot="sequencer-velocity"]')[
    row * 4 + step
  ];
  if (!(cell && bar)) {
    throw new Error(`no step ${row}:${step}`);
  }
  return { bar, cell };
}

/** Presses the cell at `row` and `step`: whether it is pressed and holds the tab stop then, and which parts rendered for it. */
async function pressCell(container: HTMLElement, row: number, step: number) {
  const { cell } = partsAt(container, row, step);
  renders.clear();
  await press(cell);
  return [
    cell.getAttribute("aria-pressed"),
    cell.getAttribute("tabindex"),
    ...rendered(),
  ];
}

describe("a press renders the parts it changes", () => {
  test("in a sequencer: none, each cell writes what it shows", async () => {
    const { container, unmount } = await mount(
      <Sequencer.Root defaultValue={EMPTY}>
        {({ rows, steps }) =>
          range(rows).map((row) => (
            <Sequencer.Row index={row} key={row}>
              <RowCells row={row} steps={steps} />
            </Sequencer.Row>
          ))
        }
      </Sequencer.Root>
    );
    try {
      expect(await pressCell(container, 1, 2)).toEqual(["true", "0"]);
      expect(await pressCell(container, 0, 3)).toEqual(["true", "0"]);
      expect(await pressCell(container, 1, 2)).toEqual(["false", "0"]);
    } finally {
      unmount();
    }
  });

  test("in a sequencer whose pattern the app holds: none, press after press", async () => {
    const { container, unmount } = await mount(<HeldSequencer />);
    try {
      expect(await pressCell(container, 1, 2)).toEqual(["true", "0"]);
      expect(await pressCell(container, 0, 3)).toEqual(["true", "0"]);
      expect(await pressCell(container, 1, 2)).toEqual(["false", "0"]);
      expect(partsAt(container, 0, 3).cell.getAttribute("aria-pressed")).toBe(
        "true"
      );
      expect(partsAt(container, 0, 3).cell.getAttribute("tabindex")).toBe("-1");
    } finally {
      unmount();
    }
  });

  test("in a sequencer's velocities: the bar set, with the input that names it", async () => {
    const { container, unmount } = await mount(<HeldSequencer />);
    const { bar } = partsAt(container, 1, 2);
    const input = bar.querySelector("input") as HTMLInputElement;
    try {
      for (const [key, velocity] of [
        ["ArrowDown", "0.75"],
        ["Home", "0"],
        ["End", "1"],
      ]) {
        renders.clear();
        // biome-ignore lint/performance/noAwaitInLoops: one key after the other
        await act(() => {
          input.dispatchEvent(
            new KeyboardEvent("keydown", { bubbles: true, key })
          );
        });
        expect([
          bar.getAttribute("data-velocity"),
          input.value,
          ...rendered(),
        ]).toEqual([velocity, velocity, "bar 1:2"]);
      }
    } finally {
      unmount();
    }
  });

  test("in a piano whose sounding keys the app lights: none, each writes that it sounds", async () => {
    const { container, render, unmount } = await mount(null);
    const light = (activeNotes: number[]) => {
      renders.clear();
      render(
        <Piano.Root activeNotes={activeNotes} maxPitch={63} minPitch={60}>
          {KEYS}
        </Piano.Root>
      );
      return [
        [...container.querySelectorAll("button")].map((el) =>
          el.hasAttribute("data-selected")
        ),
        rendered(),
      ];
    };
    try {
      light([]);
      expect(light([61])).toEqual([[false, true, false, false], []]);
      expect(light([60, 63])).toEqual([[true, false, false, true], []]);
      expect(light([])).toEqual([[false, false, false, false], []]);
    } finally {
      unmount();
    }
  });

  test("in pads: the pad struck and the one the tab stop leaves", async () => {
    const values = ["a", "b", "c", "d"];
    const { container, unmount } = await mount(
      <Pad.Root>
        {values.map((value) =>
          counted(value, <Pad.Item value={value}>{value}</Pad.Item>)
        )}
      </Pad.Root>
    );
    const pad = (value: string) => {
      const el = [...container.querySelectorAll("button")].find(
        (button) => button.textContent === value
      );
      if (!el) {
        throw new Error(`no pad ${value}`);
      }
      return el;
    };
    try {
      // The first press into the pads reaches each once: the tab stop could be on any of them.
      await press(pad("b"));
      renders.clear();
      await press(pad("c"));
      expect(rendered()).toEqual(["b", "c"]);
    } finally {
      unmount();
    }
  });
});

describe("a drag renders the part it moves", () => {
  test("in a roll whose notes the app holds: that note and its bar, whatever else is there", async () => {
    const { container, unmount } = await mount(<HeldRoll />);
    const grid = container.querySelector(
      '[data-slot="piano-roll-grid"]'
    ) as HTMLElement;
    mockRect(grid, { bottom: 40, height: 40, right: 100, width: 100 });
    const note = container.querySelector('[data-note="a"]') as HTMLElement;
    /** Drags the note to `clientX`, and returns what rendered for it. */
    const dragTo = async (clientX: number) => {
      renders.clear();
      await act(async () => {
        pointer(note, "pointermove", { clientX, clientY: 25, pointerId: 1 });
        // The frame a drag reports its moves on.
        await new Promise((resolve) => setTimeout(resolve, 30));
      });
      return [note.style.getPropertyValue("--timeline-offset"), ...rendered()];
    };
    // The drag looks for what to scroll under the pointer, which happy-dom does not say.
    const hits = document.elementsFromPoint;
    document.elementsFromPoint = () => [];
    try {
      renders.clear();
      await act(() =>
        pointer(note, "pointerdown", { clientX: 15, clientY: 25, pointerId: 1 })
      );
      // Taken, it is selected and its row sounds: each part says so itself, with no render.
      expect(rendered()).toEqual([]);
      expect(note.getAttribute("aria-pressed")).toBe("true");
      const lit = (selector: string) =>
        container.querySelector(selector)?.hasAttribute("data-selected");
      expect(lit('[data-note="a"]')).toBe(true);
      expect(lit('[data-pitch="61"]')).toBe(true);
      expect(await dragTo(25)).toEqual([
        "20",
        "bar a",
        "grid",
        "lane",
        "note a",
      ]);
      expect(await dragTo(35)).toEqual([
        "30",
        "bar a",
        "grid",
        "lane",
        "note a",
      ]);
    } finally {
      unmount();
      document.elementsFromPoint = hits;
    }
  });

  test("in a timeline: that clip, whatever else is there", async () => {
    const { container, unmount } = await mount(
      <Timeline.Root aria-label="Arrangement" duration={32} snapStep={1}>
        {ARRANGED}
      </Timeline.Root>
    );
    const lane = container.querySelector(
      '[data-slot="timeline-lane"]'
    ) as HTMLElement;
    mockRect(lane, { bottom: 40, height: 40, right: 320, width: 320 });
    const clip = container.querySelector('[data-clip="b"]') as HTMLElement;
    const header = clip.querySelector(
      '[data-slot="timeline-clip-header"]'
    ) as HTMLElement;
    /** Where the clip starts after `type` at `clientX`, the parts rendered for it, then those whose value was read. */
    const changedBy = async (
      type: "pointerdown" | "pointermove",
      clientX: number
    ) => {
      renders.clear();
      read.clear();
      await act(async () => {
        pointer(header, type, { clientX, clientY: 20, pointerId: 1 });
        // The frame a drag reports its moves on.
        await new Promise((resolve) => setTimeout(resolve, 30));
      });
      return [
        clip.style.getPropertyValue("--timeline-offset"),
        rendered(),
        [...read],
      ];
    };
    const itself = [["clip b"], ["clip b"]];
    try {
      expect(await changedBy("pointerdown", 90)).toEqual(["8", ...itself]);
      expect(await changedBy("pointermove", 110)).toEqual(["10", ...itself]);
      expect(await changedBy("pointermove", 130)).toEqual(["12", ...itself]);
    } finally {
      unmount();
    }
  });

  test("in a plot whose handles the app holds: that handle, once a move", async () => {
    const { container, unmount } = await mount(<HeldPlot />);
    const root = container.querySelector('[data-slot="plot"]') as HTMLElement;
    mockRect(root, { bottom: 100, height: 100, right: 100, width: 100 });
    const [handle] = container.querySelectorAll<HTMLElement>(
      '[data-slot="plot-handle"]'
    );
    if (!handle) {
      throw new Error("no handle");
    }
    try {
      await act(() =>
        pointer(handle, "pointerdown", {
          clientX: 20,
          clientY: 20,
          pointerId: 1,
        })
      );
      for (const clientX of [30, 40, 50]) {
        renders.clear();
        // biome-ignore lint/performance/noAwaitInLoops: one move after the other
        await act(async () => {
          pointer(handle, "pointermove", {
            clientX,
            clientY: 20,
            pointerId: 1,
          });
          // The frame a drag reports its moves on.
          await new Promise((resolve) => setTimeout(resolve, 30));
        });
        expect(Math.round(Number.parseFloat(handle.style.left))).toBe(clientX);
        expect([...renders].sort()).toEqual([
          ["a", 1],
          ["plot", 1],
        ]);
      }
    } finally {
      unmount();
    }
  });
});
