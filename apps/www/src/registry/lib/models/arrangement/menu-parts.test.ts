import { afterEach, describe, expect, test } from "bun:test";
import { placeOver, pointerMenu } from "./menu-parts";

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
