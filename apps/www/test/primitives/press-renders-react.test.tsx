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

/** A row's cells, drawn again only when the row changes, as the styled sequencer draws them: what renders a cell then is the cell's own state. */
const RowCells = memo(function CellsOfRow({
  row,
  steps,
}: {
  row: number;
  steps: number;
}) {
  return range(steps).map((step) =>
    counted(`${row}:${step}`, <Sequencer.Cell row={row} step={step} />)
  );
});

const EMPTY = [
  [false, false, false, false],
  [false, false, false, false],
];

/** A sequencer whose pattern and velocities the app holds, built anew at each change as the models hand them. */
function HeldSequencer() {
  const [value, setValue] = useState<boolean[][]>(EMPTY);
  const velocities = value.map((row) => row.map(() => 0.8));
  const change = useCallback(
    (next: readonly (readonly boolean[])[]) =>
      setValue(next.map((row) => [...row])),
    []
  );
  return (
    <Sequencer.Root
      onValueChange={change}
      value={value}
      velocities={velocities}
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

/** Presses the cell at `row` and `step`: whether it is pressed then, and which parts rendered for it. */
async function pressCell(container: HTMLElement, row: number, step: number) {
  const cell = container.querySelector(
    `[data-row="${row}"][data-step="${step}"]`
  );
  if (!cell) {
    throw new Error(`no cell ${row}:${step}`);
  }
  renders.clear();
  await press(cell);
  return { pressed: cell.getAttribute("aria-pressed"), rendered: rendered() };
}

describe("a press renders the parts it changes", () => {
  test("in a sequencer: the cell it flips and the tab stop it leaves", async () => {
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
      expect(await pressCell(container, 1, 2)).toEqual({
        pressed: "true",
        rendered: ["0:0", "1:2"],
      });
    } finally {
      unmount();
    }
  });

  test("in a sequencer whose pattern the app holds: the same two cells", async () => {
    const { container, unmount } = await mount(<HeldSequencer />);
    try {
      expect(await pressCell(container, 1, 2)).toEqual({
        pressed: "true",
        rendered: ["0:0", "1:2"],
      });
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
