import { cn } from "@/lib/utils";

/** The marker name field wears the registry's input, as small as a marker. */
export const MARKER_NAME_CLASS = cn(
  "h-8 w-full min-w-0 rounded-lg border border-transparent inset-ring bg-clip-padding inset-ring-transparent bg-input/50 px-2.5 py-1 text-base transition-colors placeholder:text-foreground/60 md:text-sm outline-none focus-visible:inset-ring-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:inset-ring-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-invalid:inset-ring-destructive data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50",
  "h-5 w-24 px-1 text-xs"
);

/** What a key does in the name field: keep the name (Enter), or give it up (Escape). */
export const nameKey = (key: string) =>
  ({ Enter: "keep", Escape: "cancel" })[key as "Enter" | "Escape"];

/**
 * A field for a marker's name, put in `host`: Enter or leaving it keeps the
 * name, Escape gives it up, and a press in it is its own, not the marker's
 * drag. It calls `done` once, with the name or `undefined`. Returns the field.
 */
export function nameField(
  host: HTMLElement,
  name: string,
  done: (name: string | undefined) => void
) {
  const input = document.createElement("input");
  input.setAttribute("aria-label", "Marker name");
  input.setAttribute("class", MARKER_NAME_CLASS);
  input.setAttribute("data-slot", "input");
  input.value = name;
  let finished = false;
  const finish = (value: string | undefined) => {
    if (!finished) {
      finished = true;
      done(value);
    }
  };
  input.addEventListener("pointerdown", (event) => event.stopPropagation());
  input.addEventListener("keydown", (event) => {
    event.stopPropagation();
    const what = nameKey(event.key);
    if (what === "keep") {
      finish(input.value);
    } else if (what === "cancel") {
      finish(undefined);
    }
  });
  input.addEventListener("blur", () => finish(input.value));
  host.replaceChildren(input);
  input.focus();
  input.select();
  return input;
}
