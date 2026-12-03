import type { AgentStep } from "@ui-sdk/react/agent";
import { z } from "zod";
import type { Mode } from "@/lab/lib/search";
import type { Query } from "@/lab/types";

export type Request =
  | { kind: "act"; steps: AgentStep[] }
  | { kind: "query"; query: Query };

const stepsSchema = z.array(
  z.object({
    action: z.string(),
    args: z.array(z.unknown()).optional(),
    ref: z.string(),
  })
);

const querySchema = z.object({
  closed: z.boolean().optional(),
  from: z.number().optional(),
  kind: z.string().optional(),
  text: z.string().optional(),
  within: z.string().optional(),
});

/** Reads what was typed for a method: the request to send, or what is wrong with it. */
export function readRequest(
  mode: Mode,
  input: unknown
): { problem: string } | { request: Request } {
  if (mode === "act") {
    const steps = stepsSchema.safeParse(input);
    return steps.success
      ? { request: { kind: "act", steps: steps.data } }
      : { problem: z.prettifyError(steps.error) };
  }
  const query = querySchema.safeParse(input);
  return query.success
    ? { request: { kind: "query", query: query.data } }
    : { problem: z.prettifyError(query.error) };
}
