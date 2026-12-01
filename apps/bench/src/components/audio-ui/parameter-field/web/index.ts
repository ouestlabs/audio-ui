import { numberInputParts } from "@/components/ui/number-input/web";
import { cn } from "@/lib/utils";

/** How the parts of the field are drawn, beyond the number input's: its name, its unit, the strip a scrub starts on. The React field wears the same. */
const parameterFieldParts = Object.freeze({
  control: "text-end font-mono",
  label: "font-normal text-muted-foreground text-xs uppercase tracking-wide",
  scrub: "px-1.5",
  unit: "font-normal text-muted-foreground",
});

/** A scrub area holding a word: the name or the unit, which a drag scrubs. */
function scrubbing(text: string, className: string) {
  const area = document.createElement("ui-number-input-scrub-area");
  area.className = numberInputParts.scrubArea;
  area.setAttribute("data-slot", "number-input-scrub-area");
  area.setAttribute("pixels-per-step", "4");
  const word = document.createElement("span");
  word.className = className;
  word.textContent = text;
  area.className = cn(numberInputParts.scrubArea, parameterFieldParts.scrub);
  area.append(word);
  return area;
}

/**
 * ui-sdk's `ui-number-input` as a page writes it, drawn as the React
 * `ParameterField` is: the name, the number, the unit. Both wear the same
 * classes.
 */
export function parameterField(
  label: string,
  { unit }: { unit?: string } = {}
) {
  const field = document.createElement("ui-number-input");
  field.setAttribute("data-slot", "number-input");
  field.className = cn(numberInputParts.root, "w-auto min-w-0");
  const group = document.createElement("ui-number-input-group");
  group.setAttribute("data-slot", "number-input-group");
  group.className = numberInputParts.group;
  const control = document.createElement("ui-number-input-control");
  control.setAttribute("data-slot", "number-input-control");
  const input = document.createElement("input");
  input.className = cn(numberInputParts.control, parameterFieldParts.control);
  input.setAttribute("aria-label", label);
  control.append(input);
  group.append(scrubbing(label, parameterFieldParts.label), control);
  if (unit) {
    group.append(scrubbing(unit, parameterFieldParts.unit));
  }
  field.append(group);
  return field;
}
