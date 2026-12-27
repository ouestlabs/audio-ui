import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { PageTools } from "@/components/site/page-tools";
import { Button } from "@/components/ui/button";
import { Knob } from "@/registry/primitives/knob/react";
import { assert, check } from "./harness.ts";

/** What Chrome gives a page to list and run its tools, as an agent does. */
interface ModelContext {
  executeTool: (tool: { name: string }, input: object) => Promise<string>;
  getTools: () => Promise<{ name: string }[]>;
}

const { modelContext } = document as unknown as { modelContext: ModelContext };

/** The MCP server's answers, in the shape the site's route sends them. */
const answer = (_url: unknown, init?: RequestInit) => {
  const { method } = JSON.parse(String(init?.body));
  const result =
    method === "tools/list"
      ? {
          tools: [
            {
              annotations: { readOnlyHint: true },
              description: "Search the docs.",
              inputSchema: {
                $schema: "http://json-schema.org/draft-07/schema#",
                properties: { query: { type: "string" } },
                type: "object",
              },
              name: "search_docs",
              title: "Search the docs",
            },
          ],
        }
      : { content: [{ text: "a knob", type: "text" }] };
  return Promise.resolve(Response.json({ id: 1, jsonrpc: "2.0", result }));
};
window.fetch = answer as typeof fetch;

const DEADLINE = 5000;
async function until<Found>(find: () => Found | Promise<Found>, what: string) {
  const start = performance.now();
  const again = async (): Promise<NonNullable<Found>> => {
    const found = await find();
    if (found) {
      return found;
    }
    assert(performance.now() - start < DEADLINE, `No ${what} came.`);
    await new Promise((resolve) => setTimeout(resolve, 20));
    return again();
  };
  return await again();
}

const toolNamed = (name: string) =>
  until(
    async () =>
      (await modelContext.getTools()).find((tool) => tool.name === name),
    `tool ${name}`
  );
const run = async (name: string, input: object) =>
  modelContext.executeTool(await toolNamed(name), input);
const turn = (value: number) =>
  run("act", {
    steps: [{ action: "setValue", args: [value], ref: "Cutoff" }],
  });

const router = createRouter({
  history: createMemoryHistory({ initialEntries: ["/"] }),
  routeTree: createRootRoute({
    component: () => [
      createElement(
        "div",
        { "data-demo": "", key: "demo" },
        createElement(
          Knob.Root,
          { defaultValue: 50 },
          createElement(Knob.Thumb, { "aria-label": "Cutoff" })
        ),
        // The rows that document a component hold its name too.
        createElement(Button, null, "Knob.Root"),
        createElement(Button, null, "Knob.Value")
      ),
      createElement(PageTools, { key: "tools" }),
    ],
  }),
});
createRoot(document.body.appendChild(document.createElement("div"))).render(
  createElement(RouterProvider, { router: router as never })
);

check("the docs' tools are the MCP server's, answered by it", async () => {
  assert(
    (await run("search_docs", { query: "knob" })).includes("a knob"),
    "The answer is not the server's."
  );
});

check("an agent reads the demo, and turns its knob once allowed", async () => {
  const input = await until(
    () => document.querySelector<HTMLInputElement>('input[type="range"]'),
    "knob"
  );
  assert(
    (await run("snapshot", {})).includes("Cutoff"),
    "The snapshot has no Cutoff."
  );
  const first = turn(80);
  const allow = await until(
    () =>
      [...document.querySelectorAll("button")].find(
        (button) => button.textContent === "Allow"
      ),
    "question"
  );
  assert(input.value === "50", "The knob turned before the answer.");
  allow.click();
  assert((await first).includes('"ok":true'), `Not turned: ${await first}`);
  assert(Number(input.value) === 80, `The knob reads ${input.value}.`);
  await turn(20);
  assert(Number(input.value) === 20, "A second turn asked again.");
  const byKind = await run("act", {
    steps: [{ action: "setValue", args: [30], ref: "knob" }],
  });
  assert(Number(input.value) === 30, `knob is not the knob: ${byKind}`);
});

check(
  "an agent sets the framework and the design, and puts it back",
  async () => {
    assert(
      (await run("set_framework", { framework: "vue" })).includes(
        '"framework":"vue"'
      ),
      "The framework is not Vue."
    );
    const { preset, previousPreset } = JSON.parse(
      await run("set_design", { style: "lyra" })
    );
    assert(preset !== previousPreset, "The design did not change.");
    const back = await run("set_design", { preset: previousPreset });
    assert(back.includes('"style":"nova"'), `Not put back: ${back}`);
    assert(
      (await run("set_design", { style: "baroque" })).includes("error"),
      "A style there is not was taken."
    );
  }
);
