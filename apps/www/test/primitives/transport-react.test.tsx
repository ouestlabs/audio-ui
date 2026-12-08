import { act } from "react";
import { createRoot } from "react-dom/client";
import { Transport } from "@/registry/primitives/transport/react/index.tsx";
import { transportSuite } from "./transport-suite.ts";

transportSuite("React", async ({ options }) => {
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  await act(() => {
    root.render(
      <Transport.Root aria-label="Transport" {...options}>
        <Transport.Rewind />
        <Transport.Play />
        <Transport.Loop />
        <Transport.Metronome />
        <Transport.Record />
        <Transport.Position />
        <Transport.Seek />
        <Transport.Time />
      </Transport.Root>
    );
  });
  return {
    act: async (interact) => {
      await act(() => {
        interact();
      });
    },
    container,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
});
