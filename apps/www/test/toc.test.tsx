import { afterEach, describe, expect, test } from "bun:test";
import "./fixtures/agent-docs";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { act, cleanup, render } from "@testing-library/react";

const { DocsTableOfContents } = await import("@/components/docs/page/toc");
const { Sidebar, SidebarProvider } = await import(
  "@/components/site/layout/sidebar"
);

const PANEL_WIDTH = /(?:^|\s)w-(\d+)(?:\s|$)/;
const OFFSET_BESIDE_PANEL = /beside-customizer:right-(\d+)(?:\s|$)/;

const nextFrame = () =>
  act(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      })
  );

/** The outline in a router of its own, as a docs page renders it: the headings shown follow the framework the address keeps. */
async function renderOutline(ownHeading?: string) {
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: createRootRoute({
      component: () => (
        <SidebarProvider sides={["right"]}>
          <h2 id={ownHeading}>Usage</h2>
          <DocsTableOfContents
            toc={[{ depth: 2, title: "Usage", url: "#usage" }]}
          />
          <Sidebar side="right" title="Customize">
            Panel
          </Sidebar>
        </SidebarProvider>
      ),
    }),
  });
  await act(() => router.load());
  return render(<RouterProvider router={router} />);
}

describe("the page's outline", () => {
  afterEach(cleanup);

  test("reads the headings when the page scrolls, not when an element inside it does", async () => {
    const page = document.createElement("div");
    const heading = document.createElement("h2");
    heading.id = "usage";
    const timeline = document.createElement("div");
    page.appendChild(heading);
    page.appendChild(timeline);
    document.body.appendChild(page);
    let reads = 0;
    heading.getBoundingClientRect = () => {
      reads += 1;
      return { top: 0 } as DOMRect;
    };
    try {
      await renderOutline();
      await nextFrame();
      reads = 0;
      timeline.dispatchEvent(new Event("scroll"));
      await nextFrame();
      expect(reads).toBe(0);
      page.dispatchEvent(new Event("scroll"));
      await nextFrame();
      expect(reads).toBe(1);
    } finally {
      page.remove();
    }
  });

  test("sits past the whole width of the customizer's panel while it is open", async () => {
    const { container } = await renderOutline("usage");
    const outline = container.querySelector("[data-pinned]");
    const panel = container.querySelector("#site-customizer");
    const offset = Number(outline?.className.match(OFFSET_BESIDE_PANEL)?.[1]);
    const width = Number(panel?.className.match(PANEL_WIDTH)?.[1]);
    expect(width).toBeGreaterThan(0);
    expect(offset).toBeGreaterThan(width);
  });
});
