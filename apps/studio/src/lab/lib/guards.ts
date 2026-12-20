import { check, lock, x } from "@audio-ui/icons/glyphs";
import type { Control } from "@/lab/types";

/** The settings every bench has: what keeps an agent from acting alone. */
export const guards: Control[] = [
  {
    description: "A person has to approve each agent step.",
    icon: check,
    key: "confirm",
    label: "data-agent-confirm",
  },
  {
    description: "The agent reads the value as redacted.",
    icon: lock,
    key: "secret",
    label: "data-agent-secret",
  },
  {
    description: "The change callback refuses what the agent sets.",
    icon: x,
    key: "cancel",
    label: "app cancels changes",
  },
];
