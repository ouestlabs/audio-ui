import { createApp, defineComponent, h, onBeforeUnmount, ref } from "vue";
import { XYPad } from "@/components/audio-ui/xypad/vue";
import { dragStep } from "@/models/gesture";
import type { Parameter } from "@/models/parameter";
import { valueAtPosition } from "@/models/parameter";

type Details = { cancel: () => void; reason: string; source?: string };

/**
 * The pad in Vue, bound to its two parameters as the React one is: `x` across
 * and `y` up, a drag is one gesture of both, either guard's refusal cancels
 * the point, and each axis reads in its parameter's unit. Returns how to take
 * it away.
 */
export function mountXYVue(into: Element, x: Parameter, y: Parameter) {
  const read = (parameter: Parameter, at: number) =>
    parameter.display(valueAtPosition(parameter.descriptor, at));
  const app = createApp(
    defineComponent(() => {
      const point = ref({ x: x.position(), y: y.position() });
      const show = () => {
        point.value = { x: x.position(), y: y.position() };
      };
      const stops = [x.subscribe(show), y.subscribe(show)];
      onBeforeUnmount(() => {
        for (const stop of stops) {
          stop();
        }
      });
      return () =>
        h(XYPad, {
          "aria-label": `${x.label} and ${y.label}`,
          "data-agent-hidden": "",
          formatValue: (at: { x: number; y: number }) =>
            `${read(x, at.x)} · ${read(y, at.y)}`,
          getAriaValueText: (at: { x: number; y: number }) =>
            `${read(x, at.x)}, ${read(y, at.y)}`,
          maxX: 1,
          maxY: 1,
          minX: 0,
          minY: 0,
          onValueChange: (at: { x: number; y: number }, details: Details) => {
            const origin = { reason: details.reason, source: details.source };
            // Either refused, the point is: a gesture this step opened is closed, both axes put back.
            const moved = dragStep([x, y], origin, () => {
              const movedX = x.setPosition(at.x, origin);
              const movedY = y.setPosition(at.y, origin);
              return { ok: movedX.ok && movedY.ok };
            });
            if (!moved.ok) {
              details.cancel();
            }
          },
          onValueCommit: () => {
            x.end();
            y.end();
          },
          stepX: 0.001,
          stepY: 0.001,
          value: point.value,
        });
    })
  );
  app.mount(into);
  return { remove: () => app.unmount() };
}
