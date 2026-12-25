import { createApp, defineComponent, h, ref } from "vue";
import { Transport as VueTransport } from "@/components/audio-ui/transport/Transport";
import "@/components/audio-ui/transport/element";
import type { TransportLoop } from "@/components/audio-ui/transport/core";
import { type LoopStore, TEMPO } from "@/lib/audio-editor";
import type { Recorder } from "@/lib/audio-editor-sound";
import type { Player } from "@/lib/models/player";

/** What the transport's record button starts and stops: a take at the playhead, taken from the microphone. */
export interface TransportRecord extends Pick<Recorder, "phase" | "subscribe"> {
  /** Starts a take where the playhead is, or stops the one going on. */
  toggle: () => void;
}

type Phase = ReturnType<Recorder["phase"]>;

/** What the record button shows in a phase: on from the press, blinking while the browser asks for the microphone. */
const recordOf = (phase: Phase) => ({
  recording: phase !== "idle",
  recordWaiting: phase === "starting",
});

/** The transport as a Vue component, over a player, its record button taking a take. Returns how to take it away. */
export function mountAudioEditorVue(
  into: Element,
  player: Player,
  loop: LoopStore,
  record: TransportRecord
) {
  const held = ref<TransportLoop>(loop.get());
  const phase = ref<Phase>(record.phase());
  const stops = [
    loop.subscribe(() => {
      held.value = loop.get();
    }),
    record.subscribe(() => {
      phase.value = record.phase();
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
          ...recordOf(phase.value),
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
    ...recordOf(record.phase()),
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
      Object.assign(element, recordOf(record.phase()));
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
