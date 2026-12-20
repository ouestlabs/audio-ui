import {
  type Component,
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  ref,
} from "vue";
import { dress, type Parts } from "@/registry/bases/audio-ui/elements/dress";

/** The element a template ref gives: the element itself, or a component's root. */
const elementOf = (made: unknown) => {
  const element =
    made && typeof made === "object" && "$el" in made
      ? (made as { $el: unknown }).$el
      : made;
  return element instanceof HTMLElement ? element : null;
};

/**
 * A primitive's root that dresses every part written in it as the React
 * element does: each wears the classes of its `data-slot` in `parts`, the
 * author's own classes after them, but for those inside what `skip`
 * selects. `defaults` are the props it is given unless the author gives
 * others.
 */
export function dressed(
  Root: Component,
  parts: Parts,
  name: string,
  {
    defaults = {},
    skip,
  }: { defaults?: Record<string, unknown>; skip?: string } = {}
) {
  return defineComponent(
    (_props, { attrs, slots }) => {
      const root = ref<unknown>(null);
      let stop: (() => void) | undefined;
      onMounted(() => {
        const el = elementOf(root.value);
        stop = el ? dress(el, parts, {}, skip) : undefined;
      });
      onBeforeUnmount(() => stop?.());
      return () => h(Root, { ...defaults, ...attrs, ref: root }, slots);
    },
    { inheritAttrs: false, name }
  );
}
