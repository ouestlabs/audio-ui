import "@/registry/primitives/transport/web/index.ts";
import { type TransportTree, transportSuite } from "./transport-suite.ts";

const kebab = (name: string) =>
  name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** The options as the custom transport's attributes, as an author writes them: callbacks are events, the player a property. */
function attributes(options: TransportTree["options"]) {
  const written: string[] = [];
  for (const [name, value] of Object.entries(options)) {
    if (
      name === "player" ||
      typeof value === "function" ||
      value === false ||
      value === undefined
    ) {
      continue;
    }
    const text = typeof value === "object" ? JSON.stringify(value) : value;
    written.push(value === true ? kebab(name) : `${kebab(name)}='${text}'`);
  }
  return written.join(" ");
}

const button = (part: string) =>
  `<audio-ui-transport-${part}><button></button></audio-ui-transport-${part}>`;

transportSuite("custom elements", async ({ options }) => {
  const container = document.body.appendChild(document.createElement("div"));
  container.innerHTML = `
    <audio-ui-transport aria-label="Transport" ${attributes(options)}>
      ${["rewind", "play", "loop", "metronome", "record"].map(button).join("")}
      <audio-ui-transport-position></audio-ui-transport-position>
      <audio-ui-transport-seek><input /></audio-ui-transport-seek>
      <audio-ui-transport-time></audio-ui-transport-time>
    </audio-ui-transport>`;
  const transport = container.querySelector(
    "audio-ui-transport"
  ) as HTMLElement & { player?: unknown };
  // Given once the element is on the page, as a script gives it.
  transport.player = options.player;
  // The callbacks are the transport's events, a cancel its preventDefault().
  const listen = (
    type: string,
    handler: (
      value: never,
      details: { cancel: () => void; reason: string }
    ) => void
  ) =>
    transport.addEventListener(type, (event) => {
      const { detail } = event as CustomEvent<{
        reason: string;
        value: never;
      }>;
      handler(detail.value, {
        cancel: () => event.preventDefault(),
        reason: detail.reason,
      });
    });
  listen("loopchange", options.onLoopChange);
  listen("metronomechange", options.onMetronomeChange);
  listen("recordingchange", options.onRecordingChange);
  await Promise.resolve();
  await Promise.resolve();
  return {
    act: async (interact) => {
      interact();
      await Promise.resolve();
      await Promise.resolve();
    },
    container,
    unmount: () => container.remove(),
  };
});
