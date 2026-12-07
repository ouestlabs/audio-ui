import type { Mode } from "@/lab/lib/search";
import type { Example } from "@/lab/types";

/** An example as the console's editor shows it: its steps, or its query, as JSON. */
export function format(example: Example) {
  return JSON.stringify(
    "steps" in example ? example.steps : example.query,
    null,
    2
  );
}

/** The bridge method an example runs with. */
export function modeOf(example: Example): Mode {
  return "steps" in example ? "act" : "query";
}

/** What the editor starts with for a method: its first example, or nothing. */
export function firstSource(examples: Example[], mode: Mode) {
  const example = examples.find((item) => modeOf(item) === mode);
  return example === undefined ? "" : format(example);
}
