import { afterEach, describe, expect, test } from "bun:test";
import { fillOnReach, make, placeOver, pointerMenu } from "./menu-parts";

afterEach(() => document.body.replaceChildren());

const boxIn = (parent: Element, role?: string) => {
  const box = document.createElement("div");
  if (role) {
    box.setAttribute("role", role);
  }
  parent.appendChild(box);
  return box;
};

describe("placeOver", () => {
  test("a menu sits in the page, out of the arrangement", () => {
    const root = boxIn(document.body);
    const { element } = pointerMenu("Clip", () => undefined);
    placeOver(root, element);
    expect(element.parentElement).toBe(document.body);
  });

  // A modal dialog makes the page inert: a menu left there shows and takes no press.
  test("it follows an arrangement moved into a dialog, and back", () => {
    const root = boxIn(document.body);
    const dialog = boxIn(document.body, "dialog");
    const { element } = pointerMenu("Clip", () => undefined);
    placeOver(root, element);
    dialog.appendChild(root);
    placeOver(root, element);
    expect(element.parentElement).toBe(dialog);
    document.body.appendChild(root);
    dialog.remove();
    placeOver(root, element);
    expect(element.parentElement).toBe(document.body);
  });
});

describe("fillOnReach", () => {
  const menuIn = (parent: Element) => {
    const button = make("button", "");
    const content = make("ui-menu-content", "");
    const menu = make("ui-menu", "", [
      make("ui-menu-trigger", "", [button]),
      content,
    ]);
    parent.appendChild(menu);
    fillOnReach(menu, content, [make("ui-menu-item", "", ["Join"])]);
    return { button, content };
  };

  test("a menu's items stay out of the page until its button is reached", () => {
    const { button, content } = menuIn(document.body);
    expect(content.childElementCount).toBe(0);
    button.focus();
    expect(content.textContent).toBe("Join");
  });

  test("a press with no pointer over it before opens it with its items", async () => {
    const { button, content } = menuIn(document.body);
    // The menu binds its button a microtask after it connects.
    await Promise.resolve();
    button.click();
    expect(content.textContent).toBe("Join");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(button.getAttribute("aria-expanded")).toBe("true");
  });

  test("the items stay the same ones once put in", () => {
    const { button, content } = menuIn(document.body);
    button.focus();
    const [item] = content.children;
    button.blur();
    button.focus();
    expect(content.children[0]).toBe(item as Element);
  });
});
