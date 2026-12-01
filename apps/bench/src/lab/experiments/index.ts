import type { Experiment } from "@/lab/types";

const all: Experiment[] = [];

/** Every component on the bench, in the order of their names. */
export const experiments = all.toSorted((a, b) =>
  a.name.localeCompare(b.name, "en")
);
