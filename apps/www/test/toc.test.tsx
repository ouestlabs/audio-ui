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

const nextFrame = () =>
  act(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      })
  );

/** The outline in a router of its own, as a docs page renders it: the headings shown follow the framework the address keeps. */
async function renderOutline() {
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: createRootRoute({
      component: () => (
        <DocsTableOfContents
          toc={[{ depth: 2, title: "Usage", url: "#usage" }]}
        />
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
});
