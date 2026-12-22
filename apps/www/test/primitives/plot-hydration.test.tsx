import { describe, expect, spyOn, test } from "bun:test";
import { act, StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { Plot } from "@/registry/primitives/plot/react/index.tsx";

// Made anew at every render, as a function written in the JSX is.
const half = () => (x: number) => x / 2;
const hertz = () => (value: number) => `${value} Hz`;

/** A plot with a curve and a grid, each given a function. */
function Page() {
  return (
    <Plot.Root maxX={100} maxY={100}>
      <Plot.Grid x={{ format: hertz() }} />
      <Plot.Curve fn={half()} />
    </Plot.Root>
  );
}

describe("server rendering of the plot", () => {
  test("a second page, and the client that hydrates it, write the same attributes", async () => {
    // A server renders many pages in one process.
    const first = renderToString(<Page />);
    const second = renderToString(<Page />);
    expect(second).toBe(first);

    const container = document.body.appendChild(document.createElement("div"));
    container.innerHTML = second;
    const error = spyOn(console, "error");
    const root = await act(() =>
      hydrateRoot(
        container,
        <StrictMode>
          <Page />
        </StrictMode>
      )
    );
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    act(() => root.unmount());
    container.remove();
  });
});
