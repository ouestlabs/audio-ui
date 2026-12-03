import { numberInput, scrubArea } from "@/components/ui/number-input/web";

/** How the parts of the field are drawn, beyond the number input's: its name, its unit, the strip a scrub starts on. The React field wears the same. */
const parameterFieldParts = Object.freeze({
  control: "text-end font-mono",
  label: "font-normal text-muted-foreground text-xs uppercase tracking-wide",
  scrub: "px-1.5",
  unit: "font-normal text-muted-foreground",
});

/** A word, as a scrub area holds it. */
function word(text: string, classes: string) {
  const span = document.createElement("span");
  span.className = classes;
  span.textContent = text;
  return scrubArea(span, parameterFieldParts.scrub);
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
  return numberInput(label, {
    after: unit ? word(unit, parameterFieldParts.unit) : undefined,
    before: word(label, parameterFieldParts.label),
    className: "w-auto min-w-0",
    controlClass: parameterFieldParts.control,
  });
}
