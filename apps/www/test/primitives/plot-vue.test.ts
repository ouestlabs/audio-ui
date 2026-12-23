import { createApp, h, nextTick, shallowRef } from "vue";
import { Plot } from "@/registry/primitives/plot/vue/index.ts";
import { plotSuite } from "./plot-suite.ts";

plotSuite("Vue", async (tree) => {
  const container = document.body.appendChild(document.createElement("div"));
  const handles = shallowRef(tree.handles);
  const app = createApp({
    render: () =>
      h(Plot.Root, tree.options, () => [
        tree.grid ? h(Plot.Grid, tree.grid) : null,
        tree.band ? h(Plot.Band, tree.band) : null,
        tree.curve ? h(Plot.Curve, tree.curve) : null,
        tree.line ? h(Plot.Line, tree.line) : null,
        tree.trace ? h(Plot.Trace, tree.trace as never) : null,
        tree.mark ? h(Plot.Mark, tree.mark) : null,
        tree.dots?.map((dot, key) => h(Plot.Dot, { key, ...dot } as never)),
        handles.value?.map((handle) =>
          h(Plot.Handle, {
            "aria-label": handle.label,
            key: handle.handle,
            ...handle,
          })
        ),
        tree.cursor
          ? h(Plot.Cursor, null, () =>
              h(Plot.CursorReadout, { format: tree.cursor?.format as never })
            )
          : null,
      ]),
  });
  app.mount(container);
  await nextTick();
  return {
    act: async (interact) => {
      interact();
      await nextTick();
    },
    container,
    move: (next) => {
      handles.value = next;
    },
    unmount: () => {
      app.unmount();
      container.remove();
    },
  };
});
