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
  inputSchema: object;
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

/**
 * Publishes the MCP server's tools until `signal` aborts. The server lists and
 * answers them, so an agent finds the same names, schemas and answers here and
 * there, written once.
 */
export async function publishDocsTools(signal: AbortSignal) {
  const { tools } = await mcp<{ tools: ServerTool[] }>(
    "tools/list",
    {},
    signal
  );
  await publishTools(
    tools.map(({ annotations, description, inputSchema, name, title }) => ({
      annotations: { readOnlyHint: annotations?.readOnlyHint },
      description,
      execute: async (input, options) => {
        try {
          const { content, isError } = await mcp<ToolAnswer>(
            "tools/call",
            { arguments: input, name },
            options?.signal
          );
          const text = content.map((part) => part.text).join("\n");
          return isError ? { error: text } : text;
        } catch (error) {
          return { error: String(error) };
        }
      },
      inputSchema,
      name,
      title,
    })),
    signal
  );
}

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
 * reader's, their answer here.
 */
export function publishDemoTools(ask: () => Promise<boolean>) {
  const agent = pageAgent();
  return registerModelTools({
    ...agent,
    act: async (input, options) =>
      (await ask()) ? agent.act(input, options) : REFUSED,
  });
}
