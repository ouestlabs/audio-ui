import { createFileRoute, redirect } from "@tanstack/react-router";
import { LabNotFound } from "@/lab/elements/fallback";
import { experiments } from "@/lab/experiments";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    const first = experiments.at(0);
    if (first !== undefined) {
      throw redirect({
        params: { component: first.id },
        to: "/lab/$component",
      });
    }
  },
  component: Empty,
});

/** What the home shows while nothing is on the bench yet: it opens the first experiment otherwise. */
function Empty() {
  return <LabNotFound id="" />;
}
