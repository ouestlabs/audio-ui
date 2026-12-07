import "@ui-sdk/web/number-input";
import { cn } from "@/lib/utils";

/** How the parts of the number input are drawn: what the custom element of a page wears, as the React parts do. */
export const numberInputParts = Object.freeze({
  root: "flex w-full flex-col gap-2",
  control:
    "h-full w-full min-w-0 flex-1 border-0 inset-ring-0 bg-transparent px-1 text-center text-base tabular-nums outline-none placeholder:text-foreground/60 md:text-sm",
  group:
    "flex h-8 w-full items-center gap-0.5 rounded-lg border border-transparent inset-ring bg-clip-padding inset-ring-transparent bg-input/50 px-0.5 transition-colors has-[input:focus-visible]:inset-ring-foreground/50 has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50 has-[input[aria-invalid=true]]:inset-ring-destructive has-[input:disabled]:opacity-50",
  scrubArea: "cursor-ew-resize text-sm font-medium select-none",
});

/** An element of the number input: its tag, its `data-slot`, its classes. */
function piece(tag: string, slot: string, classes: string) {
  const element = document.createElement(tag);
  element.setAttribute("data-slot", slot);
  element.setAttribute("class", classes);
  return element;
}

const SVG = "http://www.w3.org/2000/svg";

/** The arrows that follow the pointer while a number is scrubbed, as the React field draws them. */
function scrubCursor() {
  const cursor = piece(
    "ui-number-input-scrub-area-cursor",
    "number-input-scrub-area-cursor",
    "drop-shadow-sm"
  );
  const icon = document.createElementNS(SVG, "svg");
  icon.setAttribute("aria-hidden", "true");
  icon.setAttribute("class", "size-5");
  icon.setAttribute("fill", "currentColor");
  icon.setAttribute("viewBox", "0 0 256 256");
  const path = document.createElementNS(SVG, "path");
  path.setAttribute(
    "d",
    "M237.66,133.66l-32,32a8,8,0,0,1-11.32-11.32L212.69,136H43.31l18.35,18.34a8,8,0,0,1-11.32,11.32l-32-32a8,8,0,0,1,0-11.32l32-32a8,8,0,0,1,11.32,11.32L43.31,120H212.69l-18.35-18.34a8,8,0,0,1,11.32-11.32l32,32A8,8,0,0,1,237.66,133.66Z"
  );
  icon.append(path);
  cursor.append(icon);
  return cursor;
}

/** A strip that a drag scrubs the number from, holding `content`: the name or the unit. */
export function scrubArea(content: Element, className = "") {
  const area = piece(
    "ui-number-input-scrub-area",
    "number-input-scrub-area",
    cn(numberInputParts.scrubArea, className)
  );
  area.setAttribute("pixels-per-step", "4");
  area.append(content, scrubCursor());
  return area;
}

/**
 * ui-sdk's `ui-number-input`, drawn as the React `NumberInput` is: a group
 * holding the native input, named `label`, with what goes `before` and `after`
 * it, such as a scrubbed name and unit. Both wear the same classes.
 */
export function numberInput(
  label: string,
  {
    after,
    before,
    className = "",
    controlClass = "",
  }: {
    after?: Element;
    before?: Element;
    className?: string;
    controlClass?: string;
  } = {}
) {
  const field = piece(
    "ui-number-input",
    "number-input",
    cn(numberInputParts.root, className)
  );
  const group = piece(
    "ui-number-input-group",
    "number-input-group",
    numberInputParts.group
  );
  const control = document.createElement("ui-number-input-control");
  control.setAttribute("data-slot", "number-input-control");
  const input = document.createElement("input");
  input.setAttribute("class", cn(numberInputParts.control, controlClass));
  input.setAttribute("aria-label", label);
  control.append(input);
  group.append(
    ...[before, control, after].filter((each) => each !== undefined)
  );
  field.append(group);
  return field;
}
