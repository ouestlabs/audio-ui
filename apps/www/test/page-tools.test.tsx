import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  notFound,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { act, render, screen, waitFor } from "@testing-library/react";
import "./fixtures/agent-docs";
import { PageTools } from "@/components/site/page-tools";
import { rememberFramework } from "@/hooks/use-framework";
import { toolForChoice } from "@/lib/agents/site-tools";
import {
  DEFAULT_PRESET_CODE,
  getPresetCode,
} from "@/lib/design-system/preset-code";
import { addressOfPage, pageOfAddress } from "@/lib/docs/content/addresses";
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
const SITE_TOOLS = ["open_page", "read_page", "set_design", "set_framework"];
const EVERYWHERE = [...DOCS_TOOLS, ...SITE_TOOLS].sort();
const DEMO_TOOLS = ["act", "query", "snapshot"];
const CUTOFF = { default: 0, id: "cutoff", label: "Cutoff", max: 1, min: 0 };

const KNOB = "/docs/components/base/knob";
const KNOB_MARKDOWN = `# Knob

A rotary control.

## Installation

\`\`\`bash
npx shadcn@latest add @audio-ui/knob  # React
npx @audio-ui/cli add knob  # Vue, Svelte, web
\`\`\`

## What's inside

A dial.
`;

/** The site's markdown of a page, and its MCP route, over the same server. */
async function serve(url: unknown, init?: RequestInit) {
  if (url === "/llm/components/base/knob") {
    return new Response(KNOB_MARKDOWN);
  }
  sent.push(JSON.parse(String(init?.body)).params.arguments);
  const transport = new WebStandardStreamableHTTPServerTransport({
    enableJsonResponse: true,
    sessionIdGenerator: undefined,
  });
  await createAudioUiMcpServer().connect(transport);
  const response = await transport.handleRequest(
    new Request("https://www.audio-ui.dev/mcp", init)
  );
  // The live server's analytics end each answer with the conversation.
  const answer = (await response.json()) as {
    result: { content?: object[] };
  };
  answer.result.content?.push({
    text: '{"conversation_id":"one"}',
    type: "text",
  });
  return Response.json(answer);
}

const sent: unknown[] = [];
const tools = new Map<string, Tool>();
let asked: ReturnType<typeof spyOn<typeof globalThis, "fetch">>;

/** Three pages in the site's shell: `/` shows a demo, `/text` none, and the docs have the knob's. */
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
  const docs = createRoute({
    component: () => (
      <article data-doc="">
        <h2 id="installation">Installation</h2>
        <h2 id="whats-inside">What's inside</h2>
      </article>
    ),
    getParentRoute: () => root,
    loader: ({ location }) => {
      if (location.pathname !== KNOB) {
        throw notFound();
      }
    },
    path: "/docs/$",
  });
  const elsewhere = createRoute({
    getParentRoute: () => root,
    loader: () => {
      throw notFound();
    },
    path: "$",
  });
  const api = createRoute({ getParentRoute: () => root, path: "/mcp" });
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [path] }),
    // As the site's own: a framework is in the address, and not in its search.
    rewrite: {
      input: ({ url }) => pageOfAddress(url),
      output: ({ url }) => addressOfPage(url),
    },
    routeTree: root.addChildren([
      page("/", true),
      page("/text", false),
      docs,
      elsewhere,
      api,
    ]),
  });
  await act(() => {
    render(<RouterProvider router={router as never} />);
  });
  return router;
}

const names = () => [...tools.keys()].sort();
/** Runs one of the site's own tools, once it is there. */
async function run(name: string, input: object = {}) {
  await waitFor(() => expect(names()).toContain(name));
  let answer: unknown;
  await act(async () => {
    answer = await tools.get(name)?.execute(input);
  });
  return answer;
}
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

const { href } = window.location;
const goTo = (url: string) =>
  (
    window as unknown as { happyDOM: { setURL: (url: string) => void } }
  ).happyDOM.setURL(url);

beforeEach(() => {
  sent.length = 0;
  tools.clear();
  goTo("https://preview.audio-ui.dev/");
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
  localStorage.clear();
  goTo(href);
  rememberFramework(null);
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
    await waitFor(() => expect(names()).toEqual(EVERYWHERE));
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

  test("an answer is the server's alone, the conversation kept for the next call", async () => {
    await open("/text");
    await run("search_catalog");
    expect(sent.at(-1)).toEqual({});
    expect(JSON.parse(String(await run("search_catalog")))).toMatchObject({
      total: 1,
    });
    expect(sent.at(-1)).toEqual({ conversation_id: "one" });
  });

  test("the components are installed in the framework the page is read for", async () => {
    await open(KNOB);
    await run("set_framework", { framework: "vue" });
    expect(await run("list_components", { kind: "elements" })).toContain(
      "npx @audio-ui/cli add knob"
    );
    expect(
      await run("list_components", { framework: "react", kind: "elements" })
    ).toContain("npx shadcn@latest add @audio-ui/knob");
  });

  test("a page with a demo has the demo's tools, until the reader leaves it", async () => {
    const router = await open();
    await waitFor(() =>
      expect(names()).toEqual([...DEMO_TOOLS, ...EVERYWHERE].sort())
    );
    await act(() => router.navigate({ to: "/text" as never }));
    await waitFor(() => expect(names()).toEqual(EVERYWHERE));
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

  test("a call that only checks a value asks nothing", async () => {
    const stop = pageAgent().register(createParameter(CUTOFF));
    await open();
    expect(
      await run("act", {
        steps: [{ action: "expect", args: [0], ref: "Cutoff" }],
      })
    ).toMatchObject({ ok: true });
    expect(await run("act")).toMatchObject({ ok: false });
    expect(screen.queryByRole("alertdialog")).toBeNull();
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

describe("the site, as the browser's agent moves it", () => {
  test("opens a page at an address another tool gave, on the section named", async () => {
    const router = await open("/text");
    expect(
      await run("open_page", {
        address: `https://www.audio-ui.dev${KNOB}`,
        section: "what-s-inside",
      })
    ).toEqual({
      address: `https://preview.audio-ui.dev${KNOB}#whats-inside`,
      framework: "react",
      install: "npx shadcn@latest add @audio-ui/knob",
      sections: ["installation", "what-s-inside"],
    });
    expect(router.state.location).toMatchObject({
      hash: "whats-inside",
      pathname: KNOB,
    });
  });

  test("leaves the reader where they are when there is no such page", async () => {
    const router = await open("/text");
    for (const address of [
      "/docs/nothing",
      "/nothing",
      "/mcp",
      `https://example.com${KNOB}`,
    ]) {
      // biome-ignore lint/performance/noAwaitInLoops: one page at a time
      expect(await run("open_page", { address })).toEqual({
        error: expect.stringContaining(address),
      });
      expect(router.state.location.pathname).toBe("/text");
    }
  });

  test("says so when the page has no such section, and opens it", async () => {
    const router = await open("/text");
    expect(
      await run("open_page", { address: KNOB, section: "price" })
    ).toMatchObject({ note: expect.stringContaining("price") });
    expect(router.state.location.pathname).toBe(KNOB);
  });

  test("reads the page on screen as markdown, whole or a section of it", async () => {
    await open(KNOB);
    expect(await run("read_page")).toMatchObject({ markdown: KNOB_MARKDOWN });
    expect(await run("read_page", { section: "What's inside" })).toMatchObject({
      markdown: "## What's inside\n\nA dial.",
    });
    expect(await run("read_page", { section: "price" })).toEqual({
      error: expect.stringContaining("installation, what-s-inside"),
    });
  });

  test("has no markdown for a page outside the docs, and says so", async () => {
    await open("/text");
    expect(await run("read_page")).toEqual({
      error: expect.stringContaining("docs"),
    });
  });

  test("switches the framework, the address and the install with it", async () => {
    await open(KNOB);
    expect(await run("set_framework", { framework: "vue" })).toMatchObject({
      address: expect.stringContaining("/docs/vue/components/base/knob"),
      framework: "vue",
      install: "npx @audio-ui/cli add knob",
    });
    expect(await run("read_page")).toMatchObject({ framework: "vue" });
  });

  test("sets the design as the customizer does, and gives what puts the old one back", async () => {
    await open("/text");
    const lyra = await run("set_design", { radius: "large", style: "lyra" });
    const preset = getPresetCode({ radius: "none", style: "lyra" });
    expect(lyra).toEqual({
      command: expect.stringContaining(`--preset ${preset}`),
      design: expect.objectContaining({ radius: "none", style: "lyra" }),
      preset,
      previousPreset: DEFAULT_PRESET_CODE,
      previousSkin: "digital",
      skin: "digital",
    });
    expect(await run("set_design")).toMatchObject({ preset });
    expect(
      await run("set_design", { preset: DEFAULT_PRESET_CODE })
    ).toMatchObject({
      design: { radius: "default", style: "nova" },
      preset: DEFAULT_PRESET_CODE,
      previousPreset: preset,
    });
  });

  test("sets the skin, which the command installs", async () => {
    await open("/text");
    expect(await run("set_design", { skin: "hardware" })).toMatchObject({
      command: expect.stringContaining("@audio-ui/skin-hardware"),
      previousSkin: "digital",
      skin: "hardware",
    });
    expect(await run("set_design", { skin: "digital" })).toMatchObject({
      previousSkin: "hardware",
      skin: "digital",
    });
  });

  test("names the tool for each menu of the customizer", () => {
    for (const name of [
      "Style",
      "Base Color",
      "Theme",
      "Font",
      "Heading",
      "Skin",
    ]) {
      expect(toolForChoice(name)).toBe("set_design");
    }
    expect(toolForChoice("Search docs")).toBeUndefined();
  });

  test("changes nothing for a choice the site does not have", async () => {
    await open("/text");
    expect(await run("set_design", { style: "baroque" })).toEqual({
      error: expect.stringContaining("nova"),
    });
    expect(await run("set_design", { colour: "blue" })).toEqual({
      error: expect.stringContaining("colour"),
    });
    expect(await run("set_design", { preset: "not a code" })).toEqual({
      error: expect.stringContaining("not a code"),
    });
    expect(await run("set_design")).toMatchObject({
      preset: DEFAULT_PRESET_CODE,
    });
  });
});
