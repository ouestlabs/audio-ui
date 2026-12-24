import { afterEach, expect, spyOn, test } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import { useMenuColor } from "@/components/customizer/use-menu-color";

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

function Site({ color }: { color: string }) {
  useMenuColor(color);
  return null;
}

const frame = () =>
  act(() => new Promise<void>((done) => requestAnimationFrame(() => done())));

const addMenu = (className = "cn-menu-target") => {
  const menu = document.createElement("div");
  menu.className = className;
  document.body.appendChild(menu);
  return menu;
};

test("a menu that opens later takes the choice, and gives it back", async () => {
  const { rerender } = render(<Site color="inverted-translucent" />);
  const menu = addMenu();
  await frame();
  await frame();
  expect(menu.classList.contains("dark")).toBe(true);
  expect(menu.classList.contains("cn-menu-translucent")).toBe(true);
  rerender(<Site color="default" />);
  await frame();
  expect(menu.classList.contains("dark")).toBe(false);
  expect(menu.classList.contains("cn-menu-translucent")).toBe(false);
  rerender(<Site color="default-translucent" />);
  await frame();
  expect(menu.classList.contains("cn-menu-translucent")).toBe(true);
});

test("the page is not laid out again when no menu has to change", async () => {
  addMenu();
  render(<Site color="default" />);
  await frame();
  const layout = spyOn(document.body, "getBoundingClientRect");
  addMenu();
  await frame();
  await frame();
  expect(layout).not.toHaveBeenCalled();
  layout.mockRestore();
});

test("the page is not read again for an element that is no menu, and is for one that holds a menu", async () => {
  render(<Site color="inverted" />);
  await frame();
  const read = spyOn(document, "querySelectorAll");
  document.body.appendChild(document.createElement("div"));
  await frame();
  await frame();
  expect(read).not.toHaveBeenCalled();
  read.mockRestore();
  const portal = document.createElement("div");
  const menu = document.createElement("div");
  menu.className = "cn-menu-target";
  portal.appendChild(menu);
  document.body.appendChild(portal);
  await frame();
  await frame();
  expect(menu.classList.contains("dark")).toBe(true);
});
