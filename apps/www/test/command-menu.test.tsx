import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { CommandMenu } from "@/components/site/navigation/command-menu";
import { rememberFramework } from "@/hooks/use-framework";

const GROUPS = [
  {
    id: "start",
    name: "Get started",
    pages: [
      { isComponent: false, name: "Introduction", url: "/docs/introduction" },
    ],
  },
  {
    id: "elements",
    name: "Elements",
    pages: [
      {
        isComponent: true,
        name: "Fader",
        url: "/docs/components/base/fader",
      },
      { isComponent: true, name: "Knob", url: "/docs/components/base/knob" },
    ],
  },
  {
    id: "workstation",
    name: "Workstation",
    pages: [
      {
        isComponent: true,
        name: "Timeline",
        url: "/docs/components/base/arrangement",
      },
    ],
  },
];
const NAV = [{ href: "/docs", label: "Docs" }];

const copied: string[] = [];
const clipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");

beforeEach(() => {
  copied.length = 0;
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: (text: string) => {
        copied.push(text);
        return Promise.resolve();
      },
    },
  });
});

afterEach(() => {
  act(() => rememberFramework(null));
  if (clipboard) {
    Object.defineProperty(navigator, "clipboard", clipboard);
  }
});

const settled = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

/** The menu on a page of the docs, and what drives it. */
async function onPage() {
  const root = createRootRoute({
    component: () => <CommandMenu groups={GROUPS} navItems={NAV} />,
  });
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/docs/introduction"] }),
    routeTree: root.addChildren([
      createRoute({ getParentRoute: () => root, path: "$" }),
    ]),
  });
  await act(() => router.load());
  await act(async () => render(<RouterProvider router={router} />));
  const menu = () => screen.queryByRole("dialog");
  const field = () => screen.getByRole<HTMLInputElement>("combobox");
  const press = async (
    target: Element,
    key: string,
    held: { ctrlKey?: boolean } = {}
  ) => {
    fireEvent.keyDown(target, { key, ...held });
    await settled();
  };
  return {
    copyKeys: (target: Element) => press(target, "c", { ctrlKey: true }),
    field,
    /** What the foot of the menu says the keys do. */
    foot: () => menu()?.lastElementChild?.textContent?.trim(),
    highlighted: () =>
      menu()?.querySelector("[role=option][data-highlighted]")?.textContent,
    menu,
    open: async () => {
      fireEvent.click(screen.getByRole("button", { name: "Search" }));
      await settled();
    },
    press,
    router,
    type: async (text: string) => {
      fireEvent.input(field(), { target: { value: text } });
      await settled();
    },
  };
}

describe("the search menu", () => {
  test("opens on its first entry, and says what Enter does with it", async () => {
    const at = await onPage();
    await at.open();
    expect(at.highlighted()).toBe("Docs");
    expect(at.foot()).toBe("Go to Page");
  });

  test("Enter goes to the page highlighted and closes it", async () => {
    const at = await onPage();
    await at.open();
    await at.type("fad");
    expect(at.highlighted()).toBe("Fader");
    await at.press(at.field(), "Enter");
    expect(at.router.state.location.pathname).toBe(
      "/docs/components/base/fader"
    );
    expect(at.menu()).toBeNull();
  });

  test("the copy keys take the command of the component highlighted, and close it", async () => {
    const at = await onPage();
    await at.open();
    await at.type("knob");
    expect(at.foot()).toContain("bunx --bun shadcn@latest add @audio-ui/knob");
    await at.copyKeys(at.field());
    expect(copied).toEqual(["bunx --bun shadcn@latest add @audio-ui/knob"]);
    expect(at.menu()).toBeNull();
  });

  test("a reader of another framework copies the command of our CLI", async () => {
    rememberFramework("vue");
    const at = await onPage();
    await at.open();
    await at.type("timeline");
    await at.copyKeys(at.field());
    expect(copied).toEqual(["bunx --bun @audio-ui/cli add timeline"]);
  });

  test("a page has nothing to copy: the clipboard and the menu are left", async () => {
    const at = await onPage();
    await at.open();
    await at.type("introduction");
    expect(at.highlighted()).toBe("Introduction");
    await at.copyKeys(at.field());
    expect(copied).toEqual([]);
    expect(at.menu()).not.toBeNull();
  });

  test("nothing found is nothing to go to nor to copy", async () => {
    const at = await onPage();
    await at.open();
    await at.type("knob");
    await at.type("zzzz");
    expect(at.highlighted()).toBeUndefined();
    expect(at.foot()).toBe("");
    await at.copyKeys(at.field());
    expect(copied).toEqual([]);
  });

  test("text selected in the field is what its copy takes", async () => {
    const at = await onPage();
    await at.open();
    await at.type("knob");
    at.field().setSelectionRange(0, 4);
    await at.copyKeys(at.field());
    expect(copied).toEqual([]);
    expect(at.menu()).not.toBeNull();
  });

  test("once closed, the page's copy is the page's", async () => {
    const at = await onPage();
    await at.copyKeys(document.body);
    await at.open();
    await at.type("knob");
    await at.press(at.field(), "Escape");
    await at.press(at.field(), "Escape");
    expect(at.menu()).toBeNull();
    await at.copyKeys(document.body);
    expect(copied).toEqual([]);
  });

  test("opened again, it says what is highlighted now", async () => {
    const at = await onPage();
    await at.open();
    await at.type("knob");
    await at.copyKeys(at.field());
    await at.open();
    expect(at.highlighted()).toBe("Docs");
    expect(at.foot()).toBe("Go to Page");
  });
});
