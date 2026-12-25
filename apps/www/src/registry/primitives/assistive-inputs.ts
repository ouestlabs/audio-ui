import { definePrimitive as definePrimitiveOf } from "@ui-sdk/core";

/**
 * A screen reader or a voice command sets a native range input, then sends
 * `input` and `change`. Between the two, React puts back the value it last
 * rendered, so a part that hears `change` alone never reads the one asked. Such
 * a part takes it on `input`; the `change` that follows tells nothing more, and
 * only shows the state's value again, which some parts write outside any render.
 */
function hearInputs(slots: Record<string, any>) {
  for (const { attrs, on } of Object.values(slots)) {
    if (!on?.change || on.input) {
      continue;
    }
    const { change } = on;
    const heard = new WeakSet<HTMLInputElement>();
    on.input = (event: Event, context: any) => {
      // React also calls this for a `change` that no `input` came before.
      if (event.type === "input" && context.el?.type === "range") {
        heard.add(context.el);
        change(event, context);
      }
    };
    on.change = (event: Event, context: any) => {
      if (heard.delete(context.el)) {
        context.el.value = attrs(context.store.get(), context).value;
      } else {
        change(event, context);
      }
    };
  }
  return slots;
}

/** `definePrimitive` of the kernel, with native range inputs that assistive technology can set in every framework. */
export const definePrimitive = ((options: any) =>
  definePrimitiveOf({
    ...options,
    slots: (slot: unknown) => hearInputs(options.slots(slot)),
  })) as typeof definePrimitiveOf;
