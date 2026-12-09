import { flushSync, mount, unmount } from "svelte";
import Fixture from "./fixtures/transport.svelte";
import { transportSuite } from "./transport-suite.ts";

transportSuite("Svelte", ({ options }) => {
  const container = document.body.appendChild(document.createElement("div"));
  const app = mount(Fixture, { props: { options }, target: container });
  flushSync();
  return Promise.resolve({
    act: (interact) => {
      interact();
      flushSync();
      return Promise.resolve();
    },
    container,
    unmount: () => {
      unmount(app);
      container.remove();
    },
  });
});
