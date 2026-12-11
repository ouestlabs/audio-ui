import { describe, expect, test } from "bun:test";
import {
  hasDescendants,
  rewriteHasDescendants,
} from "../scripts/has-descendants.mts";

describe("an ancestor asked for through :is(G *) where G holds a :has()", () => {
  test("is written before the element, as Tailwind's group-has variants compile", () => {
    expect(
      rewriteHasDescendants(
        ".group-has-data-dragging\\/fader\\:opacity-100:is(:where(.group\\/fader):has([data-dragging]) *)"
      )
    ).toBe(
      ":where(.group\\/fader):has([data-dragging]) .group-has-data-dragging\\/fader\\:opacity-100"
    );
  });

  test("keeps the context before the element as an ancestor of its own", () => {
    expect(
      rewriteHasDescendants(
        '.style-nova .cn-avatar-group-count:is(:where(.group\\/avatar-group):has([data-size="lg"]) *) > svg'
      )
    ).toBe(
      ':where(.group\\/avatar-group):has([data-size="lg"]) .cn-avatar-group-count:is(.style-nova *) > svg'
    );
  });

  test("keeps the combinator that led to the element", () => {
    expect(rewriteHasDescendants(".p > .u:is(:where(.g):has(x) *)")).toBe(
      ":where(.g):has(x) .u:is(.p > *)"
    );
  });

  test("moves only the :is() that holds a :has(), and keeps a pseudo-element last", () => {
    expect(
      rewriteHasDescendants(
        '.a:is(:where(.g)[data-size="default"] *):is(:where(.g):has([data-slot="m"]) *)'
      )
    ).toBe(
      ':where(.g):has([data-slot="m"]) .a:is(:where(.g)[data-size="default"] *)'
    );
    expect(rewriteHasDescendants(".c .u:is(:where(.g):has(x) *)::after")).toBe(
      ":where(.g):has(x) .u:is(.c *)::after"
    );
  });

  test("reads escaped brackets and slashes as part of a name", () => {
    expect(
      rewriteHasDescendants(
        ".group-has-\\[\\>svg\\]\\/alert\\:col-start-2:is(:where(.group\\/alert):has(> svg) *)"
      )
    ).toBe(
      ":where(.group\\/alert):has(> svg) .group-has-\\[\\>svg\\]\\/alert\\:col-start-2"
    );
  });

  test("rewrites each selector of a list on its own", () => {
    expect(rewriteHasDescendants(".a:is(:where(.g):has(x) *), .b")).toBe(
      ":where(.g):has(x) .a, .b"
    );
  });
});

describe("a selector the rewrite leaves as it was", () => {
  test.each([
    [".has-focus-visible\\:border-ring:has(:focus-visible)"],
    [".dark\\:x:is(.dark *)"],
    [".x:not(:is(:where(.g):has(y) *))"],
    [".x:is(:where(.a):has(p) *):is(:where(.b):has(q) *)"],
    ["[data-rehype-pretty-code-figure] pre code:not([data-code-command] *)"],
  ])("%s", (selector) => {
    expect(rewriteHasDescendants(selector)).toBe(selector);
  });
});

test("the PostCSS plugin rewrites a rule's selector in place", () => {
  const rule = { selector: ".u:is(:where(.g):has(x) *)" };
  hasDescendants().Rule(rule);
  expect(rule.selector).toBe(":where(.g):has(x) .u");
});
