import { createApp, h, nextTick } from "vue";
import { Transport } from "@/registry/primitives/transport/vue/index.ts";
import { transportSuite } from "./transport-suite.ts";

transportSuite("Vue", async ({ options }) => {
  const container = document.body.appendChild(document.createElement("div"));
  const app = createApp({
    render: () =>
      h(Transport.Root, { "aria-label": "Transport", ...options }, () => [
        h(Transport.Rewind),
        h(Transport.Play),
        h(Transport.Loop),
        h(Transport.Metronome),
        h(Transport.Record),
        h(Transport.Position),
        h(Transport.Seek),
        h(Transport.Time),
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
    unmount: () => {
      app.unmount();
      container.remove();
    },
  };
});
