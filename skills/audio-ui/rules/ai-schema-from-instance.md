---
title: Schemas come from the instance
impact: HIGH
impactDescription: rejects hallucinated instruments and out-of-range steps
tags: ai, zod, schema
---

## Schemas come from the instance

Bounds, enums and lengths come from the config of the component on screen. A hard-coded schema lets the model name instruments that don't exist or steps past the grid.

**Incorrect:**

```ts
const schema = z.object({
  instrument: z.enum(["kick", "snare", "hat"]), // this kit has a clap and no hat
  step: z.number(),                            // unbounded
});
```

**Correct:**

```ts
function createDrumTools({ instruments, stepCount }: { instruments: [string, ...string[]]; stepCount: number }) {
  const toggleStep = z.object({
    instrument: z.enum(instruments),
    step: z.number().int().min(0).max(stepCount - 1),
  });
  // ...
}
```

Build the tool set with a factory that takes the config. The registry's models already do: each one's actions are checked against its own range, a note on the roll's rows and its grid, a control within its bounds, and the page's agent refuses a call the instance can't take, saying why:

```bash
npx shadcn@latest add @audio-ui/models-agent @audio-ui/models-sequence
```

```ts
import { pageAgent } from "@/lib/models/agent";

const agent = pageAgent();
const stop = agent.register(notes); // a sequence of notes: its rows and grid are its own
await agent.act({ steps: [{ action: "add", args: [{ lane: "60", length: 1, start: 0 }], ref: "Melody" }] });
agent.snapshot(); // what an agent reads: every model registered, its actions and its values
```
