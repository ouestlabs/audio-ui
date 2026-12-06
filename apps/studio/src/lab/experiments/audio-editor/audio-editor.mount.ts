import { createApp, defineComponent, h, ref } from "vue";
import { Transport as VueTransport } from "@/components/audio-ui/transport/vue";
import "@/components/audio-ui/transport/web";
import type { TransportLoop } from "@/components/audio-ui/transport/core";
import {
  type LoopStore,
  TEMPO,
} from "@/lab/experiments/audio-editor/audio-editor.loop";
import type { Player } from "@/models/player";

/** The transport as a Vue component, over a player. Returns how to take it away. */
export function mountAudioEditorVue(
  into: Element,
  player: Player,
  loop: LoopStore
) {
  const held = ref<TransportLoop>(loop.get());
  const stop = loop.subscribe(() => {
    held.value = loop.get();
  });
  const app = createApp(
    defineComponent(
      () => () =>
        h(VueTransport, {
          "aria-label": "Transport",
          loop: held.value,
          onLoopChange: (next: TransportLoop | null) => {
            if (next) {
              loop.set(next);
            }
          },
          player,
          tempo: TEMPO,
        })
    )
  );
  app.mount(into);
  return {
    remove: () => {
      stop();
      app.unmount();
    },
  };
}

/** The transport as `audio-ui-transport`, over a player. Returns how to take it away. */
export function mountAudioEditorElement(
  into: Element,
  player: Player,
  loop: LoopStore
) {
  const element = document.createElement("audio-ui-transport");
  element.setAttribute("aria-label", "Transport");
  element.setAttribute("tempo", String(TEMPO));
  Object.assign(element, { loop: loop.get(), player });
  element.addEventListener("loopchange", (event: Event) => {
    if (event instanceof CustomEvent && event.detail.value) {
      loop.set(event.detail.value as TransportLoop);
    }
  });
  const stop = loop.subscribe(() => {
    Object.assign(element, { loop: loop.get() });
  });
  into.append(element);
  return {
    remove: () => {
      stop();
      element.remove();
    },
  };
}
