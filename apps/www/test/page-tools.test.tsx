import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { act, render, screen, waitFor } from "@testing-library/react";
import "./fixtures/agent-docs";
import { PageTools } from "@/components/site/page-tools";
import { pageAgent } from "@/models/agent";
import { createParameter } from "@/models/parameter";

const { createAudioUiMcpServer } = await import("@/lib/agents/mcp-server");

// happy-dom lacks the popover API the ui-sdk popups read.
HTMLElement.prototype.showPopover = () => undefined;
HTMLElement.prototype.hidePopover = () => undefined;

interface Tool {
  execute: (input: object) => Promise<unknown>;
  inputSchema: object;
  name: string;
}

const DOCS_TOOLS = [
  "get_component_docs",
  "list_components",
  "search_catalog",
  "search_docs",
];
const DEMO_TOOLS = ["act", "query", "snapshot"];
const CUTOFF = { default: 0, id: "cutoff", label: "Cutoff", max: 1, min: 0 };

/** The site's MCP route, over the same server. */
async function serve(_url: unknown, init?: RequestInit) {
  const transport = new WebStandardStreamableHTTPServerTransport({
    enableJsonResponse: true,
    sessionIdGenerator: undefined,
  });
  await createAudioUiMcpServer().connect(transport);
  return transport.handleRequest(
    new Request("https://www.audio-ui.dev/mcp", init)
  );
}

const tools = new Map<string, Tool>();
let asked: ReturnType<typeof spyOn<typeof globalThis, "fetch">>;

/** Two pages in the site's shell: `/` shows a demo, `/text` none. */
async function open(path = "/") {
  const root = createRootRoute({
    component: () => (
      <>
        <Outlet />
        <PageTools />
      </>
    ),
  });
  const page = (at: string, demo: boolean) =>
    createRoute({
      component: () => <div data-demo={demo ? "" : undefined}>{at}</div>,
      getParentRoute: () => root,
      path: at,
    });
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [path] }),
    routeTree: root.addChildren([page("/", true), page("/text", false)]),
  });
  await act(() => {
    render(<RouterProvider router={router as never} />);
  });
  return router;
}

const names = () => [...tools.keys()].sort();
const setCutoff = (value: number) =>
  tools.get("act")?.execute({
    steps: [{ action: "set", args: [value], ref: "Cutoff" }],
  });
/** The first call, which brings the question up; what it will answer, held in an object so waiting for the page is not waiting for it. */
async function askToSet(value: number) {
  const call: { answer?: Promise<unknown> } = {};
  await act(() => {
    call.answer = setCutoff(value);
  });
  return call;
}

beforeEach(() => {
  tools.clear();
  asked = spyOn(globalThis, "fetch").mockImplementation(serve as typeof fetch);
  Object.defineProperty(document, "modelContext", {
    configurable: true,
    value: {
      registerTool: (tool: Tool, { signal }: { signal: AbortSignal }) => {
        tools.set(tool.name, tool);
        signal.addEventListener("abort", () => tools.delete(tool.name));
        return Promise.resolve();
      },
    },
  });
});

afterEach(() => {
  asked.mockRestore();
  Reflect.deleteProperty(document, "modelContext");
});

describe("the tools of a page, for the browser's agent", () => {
  test("a browser without WebMCP asks for nothing", async () => {
    Reflect.deleteProperty(document, "modelContext");
    await open();
    expect(asked).not.toHaveBeenCalled();
    expect(names()).toEqual([]);
  });

  test("every page has the docs' tools, answered as the MCP server does", async () => {
    await open("/text");
    await waitFor(() => expect(names()).toEqual(DOCS_TOOLS));
    const list = tools.get("list_components");
    expect(list?.inputSchema).toHaveProperty("properties.kind.enum");
    expect(
      JSON.parse(String(await list?.execute({ kind: "devices" })))
    ).toMatchObject([{ name: "compressor" }]);
    expect(
      await tools
        .get("get_component_docs")
        ?.execute({ name: "nothing-like-it" })
    ).toEqual({
      error: expect.stringContaining("No component named 'nothing-like-it'"),
    });
  });

  test("a page with a demo has the demo's tools, until the reader leaves it", async () => {
    const router = await open();
    await waitFor(() =>
      expect(names()).toEqual([...DEMO_TOOLS, ...DOCS_TOOLS].sort())
    );
    await act(() => router.navigate({ to: "/text" as never }));
    await waitFor(() => expect(names()).toEqual(DOCS_TOOLS));
  });

  test("the reader is asked once before an agent changes a demo, and not before it reads", async () => {
    const cutoff = createParameter(CUTOFF);
    const stop = pageAgent().register(cutoff);
    await open();
    await waitFor(() => expect(names()).toContain("act"));
    expect(await tools.get("snapshot")?.execute({})).toContainEqual(
      expect.objectContaining({ label: "Cutoff" })
    );
    expect(screen.queryByRole("alertdialog")).toBeNull();
    const first = await askToSet(0.5);
    const allow = await screen.findByRole("button", { name: "Allow" });
    expect(cutoff.agent.read()).toMatchObject({ value: 0 });
    await act(async () => allow.click());
    expect(await first.answer).toMatchObject({ ok: true });
    expect(await setCutoff(0.75)).toMatchObject({ ok: true });
    expect(cutoff.agent.read()).toMatchObject({ value: 0.75 });
    stop();
  });

  test("a reader who says no keeps the demo as it is", async () => {
    const cutoff = createParameter(CUTOFF);
    const stop = pageAgent().register(cutoff);
    await open();
    await waitFor(() => expect(names()).toContain("act"));
    const first = await askToSet(0.5);
    const refuse = await screen.findByRole("button", { name: "Don't allow" });
    await act(async () => refuse.click());
    expect(await first.answer).toMatchObject({ ok: false });
    expect(await setCutoff(0.5)).toMatchObject({ ok: false });
    expect(cutoff.agent.read()).toMatchObject({ value: 0 });
    stop();
  });
});
