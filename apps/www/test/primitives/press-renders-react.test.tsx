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
import { Sequencer } from "@/registry/primitives/sequencer/react/index.tsx";
import { pointer, range } from "./helpers.ts";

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

async function mount(node: ReactNode) {
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  await act(() => {
    root.render(node);
  });
  return {
    container,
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
