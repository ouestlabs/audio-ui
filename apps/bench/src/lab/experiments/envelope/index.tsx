import { lazy } from "react";
import { envelopeCode } from "@/lab/experiments/envelope/envelope.code";
import type { Experiment } from "@/lab/types";

const working = { disabled: false, locked: false };

export const envelope: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/envelope/envelope.bench");
    return { default: bench.EnvelopeBench };
  }),
  browserNotes: [],
  code: envelopeCode,
  confirm: "Edits the envelope",
  controls: [
    {
      description: "No more points can be added.",
      key: "locked",
      label: "maxPoints={4}",
    },
    {
      description: "Can't be edited or focused.",
      key: "disabled",
      label: "disabled",
    },
  ],
  examples: [
    {
      description: "Takes away the second point, the attack's peak.",
      label: "Remove a point",
      settings: working,
      steps: [{ action: "removePoint", args: [1], ref: "Amp" }],
    },
    {
      description: "Reports ok, and adds an empty point: the curve breaks.",
      label: "Add a point with numbers",
      settings: working,
      steps: [{ action: "addPoint", args: [0.7, 0.4], ref: "Amp" }],
    },
    {
      description: "Fails with a raw error.",
      label: "Add a point as an object",
      settings: working,
      steps: [{ action: "addPoint", args: [{ x: 0.7, y: 0.4 }], ref: "Amp" }],
    },
    {
      description: "Reads the envelope and its points.",
      label: "Read the envelope",
      query: { kind: "envelope" },
    },
    {
      description: "Finds how many points the app holds.",
      label: "Read the points",
      query: { text: "Points" },
    },
  ],
  id: "envelope",
  name: "Envelope",
  notes: [
    "An agent sees one component named by `aria-label`, with its points as `value` and the envelope's own methods as actions, `addPoint` and `removePoint`: the primitive declares no `agent` key.",
    "`removePoint` takes the index of a point and removes it. An index that doesn't exist reports ok and changes nothing.",
    "`addPoint` takes a position and an event, which an agent doesn't have. With numbers it reports ok and adds an empty point that breaks the curve; with an object it fails with a raw error.",
    "A person adds a point by pressing the curve, moves it by dragging, and edits it with the arrow keys. A disabled envelope takes no edit.",
  ],
};
