import { describe, expect, mock, test } from "bun:test";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { act, render, screen, within } from "@testing-library/react";
import { checkServer, mount } from "@ui-sdk/core/testing";
import { createAgent } from "@ui-sdk/react/agent";
import { CustomizerContext } from "@/components/customizer/customizer-context";
import { IconGrid } from "@/components/icons/icon-grid";
import {
  type IconPickerOptions,
  iconPicker,
} from "@/components/icons/icon-picker";
import { IconsProvider } from "@/components/icons/icons-context";

declare global {
  var __UI_SDK_STRICT__: boolean | undefined;
}
globalThis.__UI_SDK_STRICT__ = true;

/** Two groups of tiles, three to a row: `a b c / d e` above `f g h`. */
const MARKUP = `<root aria-label="Icons">
  <group value="Mixing"><label value="Mixing">Mixing</label>
    <item value="a">a</item><item value="b">b</item><item value="c">c</item>
    <item value="d">d</item><item value="e">e</item>
  </group>
  <group value="Files"><label value="Files">Files</label>
    <item value="f">f</item><item value="g">g</item><item value="h">h</item>
  </group>
</root>`;

const PLACES: Record<string, [number, number]> = {
  a: [0, 0],
  b: [1, 0],
  c: [2, 0],
  d: [0, 1],
  e: [1, 1],
  f: [0, 2.5],
  g: [1, 2.5],
  h: [2, 2.5],
};

/** happy-dom lays nothing out: each tile is given its box in the rows above. */
function layOut(view: ReturnType<typeof mountPicker>) {
  for (const [key, [column, row]] of Object.entries(PLACES)) {
    const tile = view.part("item", key) as HTMLElement;
    tile.getBoundingClientRect = () =>
      new DOMRect(column * 110, row * 110, 100, 100);
  }
}

const mountPicker = (options: IconPickerOptions = {}) =>
  mount(iconPicker, options, MARKUP);

const focusedValue = () => document.activeElement?.textContent;

describe("the icon picker", () => {
  test("is a listbox of named groups with one tab stop, on the icon picked", async () => {
    const view = mountPicker({ defaultValue: "e" });
    try {
      expect(view.root.getAttribute("role")).toBe("listbox");
      const groups = [...view.root.querySelectorAll('[role="group"]')];
      expect(
        groups.map(
          (group) =>
            document.getElementById(group.getAttribute("aria-labelledby") ?? "")
              ?.textContent
        )
      ).toEqual(["Mixing", "Files"]);
      const stops = [...view.root.querySelectorAll('[tabindex="0"]')];
      expect(stops.map((stop) => stop.textContent)).toEqual(["e"]);
      expect(view.part("item", "e")?.getAttribute("aria-selected")).toBe(
        "true"
      );
      expect(view.part("item", "a")?.getAttribute("aria-selected")).toBe(
        "false"
      );
      await view.keys("Tab");
      expect(focusedValue()).toBe("e");
    } finally {
      view.unmount();
    }
  });

  test("the arrows go to the nearest icon on screen, across groups, and the selection follows", async () => {
    const view = mountPicker({ defaultValue: "a" });
    layOut(view);
    try {
      await view.keys("Tab", "ArrowRight");
      expect(view.state.value).toBe("b");
      await view.keys("ArrowDown");
      expect(view.state.value).toBe("e");
      await view.keys("ArrowDown");
      expect(view.state.value).toBe("g");
      await view.keys("ArrowUp", "ArrowLeft");
      expect(view.state.value).toBe("d");
      await view.keys("End");
      expect(view.state.value).toBe("h");
      await view.keys("Home");
      expect(view.state.value).toBe("a");
      expect(focusedValue()).toBe("a");
      expect(view.changes.at(-1)).toMatchObject({
        reason: "list-navigation",
        source: "keyboard",
      });
    } finally {
      view.unmount();
    }
  });

  test("at an edge an arrow stays on its icon, and the page does not scroll", async () => {
    const view = mountPicker({ defaultValue: "a" });
    layOut(view);
    const prevented: boolean[] = [];
    view.root.addEventListener("keydown", (event) =>
      prevented.push(event.defaultPrevented)
    );
    try {
      await view.keys("Tab", "ArrowLeft", "ArrowUp");
      expect(focusedValue()).toBe("a");
      expect(view.state.value).toBe("a");
      expect(view.changes).toEqual([]);
      expect(prevented).toEqual([true, true]);
    } finally {
      view.unmount();
    }
  });

  test("a click, Enter and Space press an icon, even the one picked", async () => {
    const actions: string[] = [];
    const view = mountPicker({
      defaultValue: "b",
      onAction: (value: string) => actions.push(value),
    });
    layOut(view);
    try {
      await view.click(view.part("item", "b") as HTMLElement);
      expect(actions).toEqual(["b"]);
      expect(view.changes).toEqual([]);
      await view.keys("Enter", "ArrowRight", "Space");
      expect(actions).toEqual(["b", "b", "c"]);
      await view.click(view.part("item", "f") as HTMLElement);
      expect(actions).toEqual(["b", "b", "c", "f"]);
      expect(view.state.value).toBe("f");
      expect(view.changes.at(-1)).toMatchObject({
        reason: "item-press",
        source: "mouse",
      });
    } finally {
      view.unmount();
    }
  });

  test("renders on the server with one tab stop, on the icon picked", () => {
    const html = checkServer(iconPicker, { defaultValue: "e" }, MARKUP);
    const page = new DOMParser().parseFromString(html, "text/html");
    expect(
      [...page.querySelectorAll('[tabindex="0"]')].map(
        (stop) => stop.textContent
      )
    ).toEqual(["e"]);
  });
});

/** The icons' grid on a page at `address`, in a router of its own: the page keeps what it shows in its address. */
async function renderPage(address: string, open: (open: boolean) => void) {
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [`/icons${address}`] }),
    routeTree: createRootRoute({
      component: () => (
        <CustomizerContext
          value={{
            customizerOpen: false,
            setCustomizerOpen: open,
            toggleCustomizer: () => undefined,
          }}
        >
          <IconsProvider>
            <IconGrid />
          </IconsProvider>
        </CustomizerContext>
      ),
    }),
  });
  await act(() => router.load());
  return render(<RouterProvider router={router} />);
}

const agent = createAgent();
const ignore = () => undefined;

describe("the icons' grid", () => {
  test("shows the icon of the address as picked, the one tab stop of the list", async () => {
    await renderPage("?icon=lowpass", ignore);
    const list = screen.getByRole("listbox", { name: "Icons" });
    const picked = within(list).getByRole("option", { selected: true });
    expect(picked.textContent).toBe("lowpass");
    expect(
      [...list.querySelectorAll('[tabindex="0"]')].map(
        (stop) => stop.textContent
      )
    ).toEqual(["lowpass"]);
    expect(within(list).getByRole("group", { name: "Filters" })).toBeTruthy();
  });

  test("a press opens the panel, even on the icon picked", async () => {
    const open = mock((_open: boolean) => undefined);
    await renderPage("?icon=lowpass", open);
    const list = screen.getByRole("listbox", { name: "Icons" });
    const picked = within(list).getByRole("option", { selected: true });
    await act(async () => picked.click());
    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenLastCalledWith(true);
    const other = within(list).getByRole("option", { name: "highpass" });
    await act(async () => other.click());
    expect(open).toHaveBeenCalledTimes(2);
    expect(
      within(list).getByRole("option", { selected: true }).textContent
    ).toBe("highpass");
  });

  test("an agent finds the list by its name and picks an icon in it", async () => {
    const open = mock((_open: boolean) => undefined);
    await renderPage("", open);
    const entry = agent
      .snapshot()
      .find((candidate) => !candidate.offPage && candidate.label === "Icons");
    expect(entry?.actions).toContain("choose");
    let done: Awaited<ReturnType<typeof agent.act>> | undefined;
    await act(async () => {
      done = await agent.act({
        steps: [{ action: "choose", args: ["fader"], ref: "Icons" }],
      });
    });
    expect(done?.ok, done?.error?.message).toBe(true);
    expect(screen.getByRole("option", { selected: true }).textContent).toBe(
      "fader"
    );
    expect(open).toHaveBeenLastCalledWith(true);
  });
});
