import { createApp, defineComponent, h } from "vue";
import { Transport as VueTransport } from "@/components/audio-ui/transport/vue";
import "@/components/audio-ui/transport/web";
import type { TransportLoop } from "@/components/audio-ui/transport/core";
import type { Player } from "@/models/player";

/** The loop to start from: beats 4 to 8, off. */
export const LOOP: TransportLoop = { end: 8, on: false, start: 4 };

/** The transport as a Vue component, over a player. Returns how to take it away. */
export function mountTransportVue(
  into: Element,
  player: Player,
  tempo: number
) {
  const app = createApp(
    defineComponent(
      () => () =>
        h(VueTransport, {
          "aria-label": "Transport",
          defaultLoop: LOOP,
          player,
          tempo,
        })
    )
  );
  app.mount(into);
  return { remove: () => app.unmount() };
}

/** The transport as `audio-ui-transport`, over a player. Returns how to take it away. */
export function mountTransportElement(
  into: Element,
  player: Player,
  tempo: number
) {
  const element = document.createElement("audio-ui-transport");
  element.setAttribute("aria-label", "Transport");
  element.setAttribute("tempo", String(tempo));
  Object.assign(element, { defaultLoop: LOOP, player });
  into.append(element);
  return { remove: () => element.remove() };
}
