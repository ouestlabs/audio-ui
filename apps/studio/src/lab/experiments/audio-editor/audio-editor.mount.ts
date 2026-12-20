import { createApp, defineComponent, h, ref } from "vue";
import { Transport as VueTransport } from "@/components/audio-ui/transport/vue";
import "@/components/audio-ui/transport/web";
import type { TransportLoop } from "@/components/audio-ui/transport/core";
import {
  type LoopStore,
  TEMPO,
} from "@/lab/experiments/audio-editor/audio-editor.loop";
import type { Player } from "@/lib/models/player";

/** What the transport's record button starts and stops: a take at the playhead, taken from the microphone. */
export interface TransportRecord {
  /** Whether a take is being recorded. */
  recording: () => boolean;
  subscribe: (listener: () => void) => () => void;
  /** Starts a take where the playhead is, or stops the one going on. */
  toggle: () => void;
}

/** The transport as a Vue component, over a player, its record button taking a take. Returns how to take it away. */
export function mountAudioEditorVue(
  into: Element,
  player: Player,
  loop: LoopStore,
  record: TransportRecord
) {
  const held = ref<TransportLoop>(loop.get());
  const recording = ref(record.recording());
  const stops = [
    loop.subscribe(() => {
      held.value = loop.get();
    }),
    record.subscribe(() => {
      recording.value = record.recording();
    }),
  ];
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
          onRecordingChange: record.toggle,
          player,
          recordable: true,
          recording: recording.value,
          tempo: TEMPO,
        })
    )
  );
  app.mount(into);
  return {
    remove: () => {
      for (const stop of stops) {
        stop();
      }
      app.unmount();
    },
  };
}

/** The transport as `audio-ui-transport`, over a player, its record button taking a take. Returns how to take it away. */
export function mountAudioEditorElement(
  into: Element,
  player: Player,
  loop: LoopStore,
  record: TransportRecord
) {
  const element = document.createElement("audio-ui-transport");
  element.setAttribute("aria-label", "Transport");
  element.setAttribute("recordable", "");
  element.setAttribute("tempo", String(TEMPO));
  Object.assign(element, {
    loop: loop.get(),
    player,
    recording: record.recording(),
  });
  element.addEventListener("loopchange", (event: Event) => {
    if (event instanceof CustomEvent && event.detail.value) {
      loop.set(event.detail.value as TransportLoop);
    }
  });
  element.addEventListener("recordingchange", record.toggle);
  const stops = [
    loop.subscribe(() => {
      Object.assign(element, { loop: loop.get() });
    }),
    record.subscribe(() => {
      Object.assign(element, { recording: record.recording() });
    }),
  ];
  into.append(element);
  return {
    remove: () => {
      for (const stop of stops) {
        stop();
      }
      element.removeEventListener("recordingchange", record.toggle);
      element.remove();
    },
  };
}
