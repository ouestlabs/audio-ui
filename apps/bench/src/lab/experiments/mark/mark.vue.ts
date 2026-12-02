import { createApp, defineComponent, h, ref } from "vue";
import { looks, type MarkLook } from "@/components/audio-ui/mark/core";
import { Mark } from "@/components/audio-ui/mark/vue";

/** The mark as a Vue component, which draws again when its look changes. Returns the look's setter and how to take it away. */
export function mountMarkVue(into: Element, first: MarkLook = looks.audioUi) {
  const look = ref<MarkLook>(first);
  const app = createApp(
    defineComponent(
      () => () =>
        h(Mark, { class: "text-[10rem] text-foreground", look: look.value })
    )
  );
  app.mount(into);
  return {
    remove: () => app.unmount(),
    setLook: (next: MarkLook) => {
      look.value = next;
    },
  };
}
