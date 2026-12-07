import { describe, expect, it } from "bun:test";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { act, render, screen } from "@testing-library/react";
import { changeSettings, readSearch, resetSetup } from "@/lab/lib/search";
import { Route } from "@/routes/lab.$component";

async function open(path: string) {
  const root = createRootRoute();
  const lab = createRoute({
    component: () => <p>Lab</p>,
    getParentRoute: () => root,
    path: "/lab/$component",
    search: { middlewares: Route.options.search?.middlewares ?? [] },
    validateSearch: readSearch,
  });
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [path] }),
    routeTree: root.addChildren([lab]),
  });
  await act(async () => {
    render(<RouterProvider router={router} />);
    await router.load();
  });
  await screen.findByText("Lab");
  return router;
}

/** Waits for a navigation, letting React finish what it renders. */
async function settled(navigation: Promise<void>) {
  await act(async () => {
    await navigation;
  });
}
describe("the lab's link", () => {
  it("keeps only the values it knows", () => {
    expect(
      readSearch({
        framework: "angular",
        on: "disabled",
        panel: "nope",
        policy: 3,
        tab: "code",
        width: "5000",
        x: 1,
      })
    ).toStrictEqual({
      framework: undefined,
      mode: undefined,
      on: "disabled",
      panel: undefined,
      policy: undefined,
      tab: "code",
      width: 960,
    });
  });

  it("reads the framework when it is one it knows", () => {
    expect(readSearch({ framework: "web" }).framework).toBe("web");
  });

  it("changes one setting and keeps the rest of the link", () => {
    expect(
      changeSettings({ on: "rtl", tab: "code", width: 390 }, { disabled: true })
    ).toStrictEqual({ on: "rtl,disabled", tab: "code", width: 390 });
  });

  it("resets the settings and the width, and keeps the view and the policy", () => {
    const { on, width, ...view } = resetSetup({
      on: "rtl",
      policy: "ask",
      tab: "code",
      width: 390,
    });
    expect([on, width]).toStrictEqual([undefined, undefined]);
    expect(view).toStrictEqual({ policy: "ask", tab: "code" });
  });

  it("keeps the view, the policy and the framework on the way to another component, and drops its settings", async () => {
    const router = await open(
      "/lab/instrument?on=disabled&width=390&tab=code&policy=refuse&framework=web"
    );
    await settled(
      router.navigate({
        params: { component: "drum-machine" },
        to: "/lab/$component",
      })
    );
    expect(router.state.location.href).toBe(
      "/lab/drum-machine?framework=web&tab=code&policy=refuse"
    );
  });

  it("never hands the page a value it doesn't know", async () => {
    const router = await open(
      "/lab/instrument?on=1&width=wide&tab=zzz&policy=root"
    );
    const search: unknown = router.state.matches.at(-1)?.search;
    expect(search).toStrictEqual(
      expect.objectContaining({
        on: undefined,
        policy: undefined,
        tab: undefined,
        width: undefined,
      })
    );
  });

  it("leaves a default out of the link", async () => {
    const router = await open("/lab/instrument?tab=code&policy=refuse");
    await settled(
      router.navigate({
        params: { component: "instrument" },
        search: (current) => ({ ...current, tab: "settings" as const }),
        to: "/lab/$component",
      })
    );
    expect(router.state.location.href).toBe("/lab/instrument?policy=refuse");
  });

  it("keeps both of two changes made at once", async () => {
    const router = await open("/lab/instrument?tab=code");
    const change = (key: string) =>
      router.navigate({
        params: { component: "instrument" },
        replace: true,
        search: (current) => changeSettings(current, { [key]: true }),
        to: "/lab/$component",
      });
    await act(async () => {
      await Promise.all([change("disabled"), change("rtl")]);
    });
    const link = new URLSearchParams(router.state.location.searchStr);
    expect([link.get("on"), link.get("tab")]).toStrictEqual([
      "disabled,rtl",
      "code",
    ]);
  });
});
