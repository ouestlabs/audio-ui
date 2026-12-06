import { createApp, defineComponent, h } from "vue";
import { XYPad } from "@/components/audio-ui/xypad/vue";
import type { Parameter } from "@/models/parameter";
import { useXY } from "@/models/vue";

/**
 * The pad in Vue, bound to its two parameters as the React one is: `x` across
 * and `y` up, a drag is one gesture of both, either guard's refusal cancels
 * the point, and each axis reads in its parameter's unit. Returns how to take
 * it away.
 */
export function mountXYVue(into: Element, x: Parameter, y: Parameter) {
  const app = createApp(
    defineComponent(() => {
      const pad = useXY(x, y);
      return () => h(XYPad, pad.value);
    })
  );
  app.mount(into);
  return { remove: () => app.unmount() };
}
