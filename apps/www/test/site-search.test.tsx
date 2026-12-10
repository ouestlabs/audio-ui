import { describe, expect, test } from "bun:test";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { act, render } from "@testing-library/react";
import { readPresetCode } from "@/lib/design-system/preset-code";
import { useDesignSystemSearchParams } from "@/lib/design-system/search-params";
import {
  oneOf,
  searchBoolean,
  searchInteger,
  searchText,
  useSearchParams,
} from "@/lib/site/search";

/** Renders `use` on a page at `address` and hands back what it returned last, and the router. */
async function onPage<Value>(address: string, use: () => Value) {
  const seen: { current?: Value } = {};
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [`/docs${address}`] }),
    routeTree: createRootRoute({
      component: () => {
        seen.current = use();
        return null;
      },
    }),
  });
  await act(() => router.load());
  render(<RouterProvider router={router} />);
  return { router, seen: seen as { current: Value } };
}

const READERS = {
  custom: searchBoolean,
  q: searchText,
  size: searchInteger,
  skin: oneOf(["digital", "neu"]),
};

describe("the address", () => {
  test("reads each value it knows, as the router parsed it, and nothing for another", async () => {
    const { seen } = await onPage(
      "?skin=neu&size=100&custom=true&q=123&other=1",
      () => useSearchParams(READERS)[0]
    );
    expect(seen.current).toEqual({
      custom: true,
      q: "123",
      size: 100,
      skin: "neu",
    });
  });

  test("reads a value it does not know as none", async () => {
    const { seen } = await onPage(
      "?skin=bogus&size=large",
      () => useSearchParams(READERS)[0]
    );
    expect(seen.current).toEqual({
      custom: null,
      q: null,
      size: null,
      skin: null,
    });
  });

  test("a change keeps the page and the other values, and null takes a key out", async () => {
    const { router, seen } = await onPage("?skin=neu&other=1", () =>
      useSearchParams(READERS)
    );
    await act(async () => seen.current[1]({ q: "lowpass", skin: null }));
    expect(router.state.location.pathname).toBe("/docs");
    expect(router.state.location.search).toEqual({ other: 1, q: "lowpass" });
    expect(seen.current[0].q).toBe("lowpass");
    expect(seen.current[0].skin).toBeNull();
  });
});

describe("the design in the address", () => {
  test("is one preset code, the separate values old links carry taken out", async () => {
    const { router, seen } = await onPage("?style=rhea&item=knob", () =>
      useDesignSystemSearchParams()
    );
    expect(seen.current[0].style).toBe("rhea");
    await act(async () => seen.current[1]({ theme: "blue" }));
    const search = router.state.location.search as Record<string, unknown>;
    expect(search.style).toBeUndefined();
    expect(search.item).toBe("knob");
    expect(readPresetCode(String(search.preset))).toMatchObject({
      style: "rhea",
      theme: "blue",
    });
    expect(seen.current[0].theme).toBe("blue");
  });
});
