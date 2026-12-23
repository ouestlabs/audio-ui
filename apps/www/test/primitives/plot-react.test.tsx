import { act } from "react";
import { createRoot } from "react-dom/client";
import { Plot } from "@/registry/primitives/plot/react/index.tsx";
import { type PlotTree, plotSuite } from "./plot-suite.ts";

const view = (tree: PlotTree) => (
  <Plot.Root {...tree.options}>
    {tree.grid ? <Plot.Grid {...tree.grid} /> : null}
    {tree.band ? <Plot.Band {...tree.band} /> : null}
    {tree.curve ? <Plot.Curve {...tree.curve} /> : null}
    {tree.line ? <Plot.Line {...tree.line} /> : null}
    {tree.trace ? (
      <Plot.Trace {...(tree.trace as never as { source: never })} />
    ) : null}
    {tree.mark ? <Plot.Mark {...tree.mark} /> : null}
    {tree.dots?.map((dot, index) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list.
      <Plot.Dot key={index} {...(dot as object)} />
    ))}
    {tree.handles?.map((handle) => (
      <Plot.Handle aria-label={handle.label} key={handle.handle} {...handle} />
    ))}
    {tree.cursor ? (
      <Plot.Cursor>
        <Plot.CursorReadout format={tree.cursor.format} />
      </Plot.Cursor>
    ) : null}
  </Plot.Root>
);

plotSuite("React", async (tree) => {
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  await act(() => {
    root.render(view(tree));
  });
  return {
    act: async (interact) => {
      await act(() => {
        interact();
      });
    },
    container,
    move: (handles) => root.render(view({ ...tree, handles })),
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
});
