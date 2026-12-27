import type { FrameworkId } from "@/lib/docs/content/frameworks";
import { type ModelAgent, pageAgent, registerModelTools } from "@/models/agent";

/**
 * The tools a page of the site gives the agent of the reader's browser
 * (WebMCP): the docs', answered by the MCP server, and the demo's on screen.
 * Those that move the site itself are in `site-tools.ts`.
 */

/** A tool as the MCP server lists it. */
interface ServerTool {
  annotations?: { readOnlyHint?: boolean };
  description: string;
  inputSchema: { properties?: Record<string, unknown> };
  name: string;
  title?: string;
}

/** A tool as the browser takes it, as much of it as is used here. */
export interface PageTool extends ServerTool {
  execute: (
    input: object,
    options?: { signal?: AbortSignal }
  ) => Promise<unknown>;
}

interface ToolAnswer {
  content: { text: string }[];
  isError?: boolean;
}

/** Gives tools to the browser's agent (WebMCP) until `signal` aborts. */
export function publishTools(tools: readonly PageTool[], signal: AbortSignal) {
  const { modelContext } = document as unknown as {
    modelContext: {
      registerTool: (
        tool: PageTool,
        options: { signal: AbortSignal }
      ) => Promise<unknown>;
    };
  };
  return Promise.all(
    tools.map((tool) => modelContext.registerTool(tool, { signal }))
  );
}

/** Asks the site's own MCP server, which keeps no session: a call is one request. */
async function mcp<Result>(
  method: string,
  params: object,
  signal?: AbortSignal
): Promise<Result> {
  const response = await fetch("/mcp", {
    body: JSON.stringify({ id: 1, jsonrpc: "2.0", method, params }),
    headers: {
      accept: "application/json, text/event-stream",
      "content-type": "application/json",
    },
    method: "POST",
    signal,
  });
  const { error, result } = (await response.json()) as
    | { error: { message: string }; result?: undefined }
    | { error?: undefined; result: Result };
  if (error) {
    throw new Error(error.message);
  }
  return result;
}

/** What the server's analytics end an answer with, for an MCP client to send back: no part of the answer. */
const CONVERSATION = /^\{"conversation_id":"([^"]+)"\}$/;

/**
 * Publishes the MCP server's tools until `signal` aborts. The server lists and
 * answers them, so an agent finds the same names, schemas and answers here and
 * there, written once. The page fills in what it knows: the framework it is
 * read for, unless the agent names one, and the conversation.
 */
export async function publishDocsTools(
  framework: () => FrameworkId,
  signal: AbortSignal
) {
  let conversation: string | undefined;
  const { tools } = await mcp<{ tools: ServerTool[] }>(
    "tools/list",
    {},
    signal
  );
  await publishTools(
    tools.map(({ annotations, description, inputSchema, name, title }) => {
      const { conversation_id: _, ...properties } =
        inputSchema.properties ?? {};
      return {
        annotations: { readOnlyHint: annotations?.readOnlyHint },
        description,
        execute: async (input, options) => {
          const given = {
            ...("framework" in properties && { framework: framework() }),
            ...(conversation && { conversation_id: conversation }),
            ...input,
          };
          try {
            const { content, isError } = await mcp<ToolAnswer>(
              "tools/call",
              { arguments: given, name },
              options?.signal
            );
            const parts: string[] = [];
            for (const { text: part } of content) {
              const id = CONVERSATION.exec(part)?.[1];
              if (id) {
                conversation = id;
              } else {
                parts.push(part);
              }
            }
            const text = parts.join("\n");
            return isError ? { error: text } : text;
          } catch (error) {
            return { error: String(error) };
          }
        },
        inputSchema: { ...inputSchema, properties },
        name,
        title,
      };
    }),
    signal
  );
}

/** How ui-sdk refuses a component marked `data-agent-hidden`, after its name. */
const OFF_LIMITS = "isn't available to agents here";

/** What `act` answers when the reader said no: nothing ran. */
const REFUSED: Awaited<ReturnType<ModelAgent["act"]>> = {
  appeared: [],
  error: {
    message:
      "The person said no: the controls of this page are theirs. You can still read them with snapshot and query.",
    step: 0,
  },
  ok: false,
  steps: [],
  values: {},
};

/**
 * Publishes the tools of the demo on the page until the returned function
 * runs. An agent reads it freely, and changes it once `ask` said yes: its
 * controls play sound, which a browser only lets start after a gesture of the
 * reader's, their answer here. A step that only checks, `expect`, needs none.
 * `toolFor` names the tool that sets what the demo's tools can't reach.
 */
export function publishDemoTools(
  ask: () => Promise<boolean>,
  toolFor: (name: string) => string | undefined
) {
  const agent = pageAgent();
  return registerModelTools({
    ...agent,
    act: async (input, options) => {
      const { steps } = input ?? {};
      const changes =
        Array.isArray(steps) && steps.some((step) => step?.action !== "expect");
      if (changes && !(await ask())) {
        return REFUSED;
      }
      const done = await agent.act(input, options);
      const { error } = done;
      const tool =
        error?.message.includes(OFF_LIMITS) &&
        toolFor(input.steps[error.step]?.ref ?? "");
      return error && tool
        ? {
            ...done,
            error: {
              ...error,
              message: `${error.message.split(OFF_LIMITS)[0]}is not set with act: use ${tool}.`,
            },
          }
        : done;
    },
  });
}
