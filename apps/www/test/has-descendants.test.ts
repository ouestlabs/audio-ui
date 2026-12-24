import { describe, expect, test } from "bun:test";
import {
  askParentsFirst,
  flattenAncestors,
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

  test("is written so for an attribute in a :where() too, as shadcn's style asks a command's item", () => {
    expect(
      rewriteHasDescendants(
        '.style-nova .cn-command-shortcut:is(:where(.group\\/command-item):where([data-selected="true"]) *)'
      )
    ).toBe(
      ':where(.group\\/command-item):where([data-selected="true"]) .cn-command-shortcut:is(.style-nova *)'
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

describe("an ancestor asked for through :is(G *) or :is(G > *) in a selector's first compound", () => {
  test("is written as a list of descendants, as Tailwind's *: and **: variants compile", () => {
    expect(flattenAncestors(":is(.\\*\\:size-4 > *)")).toBe(
      ".\\*\\:size-4 > *"
    );
    expect(flattenAncestors(":is(.\\*\\*\\:text-sm *)")).toBe(
      ".\\*\\*\\:text-sm *"
    );
  });

  test("keeps the rest of the compound on the element", () => {
    expect(flattenAncestors(':is(.a *)[data-slot="b"]')).toBe(
      '.a [data-slot="b"]'
    );
    expect(flattenAncestors(".x:is(.a > *):hover")).toBe(".a > .x:hover");
    expect(flattenAncestors(":is(.a > *):is(svg)")).toBe(".a > :is(svg)");
    expect(flattenAncestors(":is(.a *)::before")).toBe(".a ::before");
  });

  test("flattens an :is() inside one first", () => {
    expect(
      flattenAncestors(
        ':is(:is(.style-nova .cn-menu-translucent *)[data-variant="destructive"] *)'
      )
    ).toBe('.style-nova .cn-menu-translucent [data-variant="destructive"] *');
  });

  test("keeps the compounds after the first", () => {
    expect(flattenAncestors(":is(.a *) > .b .c")).toBe(".a * > .b .c");
  });

  test("leaves alone what a list of descendants could not say the same", () => {
    for (const selector of [
      // A context before: its ancestors and G have no order between them.
      ".ctx .b:is(.a *)",
      // :where() weighs nothing; written out, it would weigh its class.
      ":where(.a *)",
      ":is(.a *, .b *)",
      ":not(:is(.a *))",
      ":is(.a + *)",
      // Two ancestors in one compound have no order between them either.
      ":is(.a *):is(.b *)",
      ".a:is(svg)",
    ]) {
      expect(flattenAncestors(selector)).toBe(selector);
    }
  });

  test("rewrites each selector of a list on its own", () => {
    expect(flattenAncestors(":is(.a *) .b, .c")).toBe(".a * .b, .c");
  });
});

describe("a :has() that nothing narrows but its parent", () => {
  test("has its parent asked first, as shadcn's trace and Tailwind's *:has variants need", () => {
    expect(
      askParentsFirst(
        '.style-nova .cn-trace > :has( > [data-slot="trace-line"]):focus-visible'
      )
    ).toBe(
      ':is(.style-nova .cn-trace > *):has( > [data-slot="trace-line"]):focus-visible'
    );
    expect(askParentsFirst(".\\*\\:has-x > :has(> .x) p")).toBe(
      ":is(.\\*\\:has-x > *):has(> .x) p"
    );
  });

  test("is found in a :not(), after attributes, in the :is() of a list nesting left", () => {
    expect(
      askParentsFirst(
        ":is(.s .row > [data-slot]:not([data-a]):not(:has(~ [data-slot])), .s .col > [data-slot]:not(:has(~ [data-slot])))"
      )
    ).toBe(
      ":is([data-slot]:not([data-a]):is(.s .row > *):not(:has(~ [data-slot])), [data-slot]:is(.s .col > *):not(:has(~ [data-slot])))"
    );
  });

  test("is found without its spaces, as a build's minifier writes it", () => {
    expect(
      askParentsFirst(
        ":is(.s .row>[data-slot]:not([data-a]):not(:has(~[data-slot])),.s .col>[data-slot]:not(:has(~[data-slot])))"
      )
    ).toBe(
      ":is([data-slot]:not([data-a]):is(.s .row > *):not(:has(~[data-slot])), [data-slot]:is(.s .col > *):not(:has(~[data-slot])))"
    );
    expect(askParentsFirst(".a>.b:has(>i)")).toBe(".a>.b:has(>i)");
  });

  test("is left alone when the element is narrowed already, or the parent's state counts", () => {
    for (const selector of [
      ".a > .b:has(> i)",
      ".a > div:has(> i)",
      ".a > :where(.g):has(> i)",
      ":is(.a > *):has(> i)",
      ".a .b:has(> i)",
      ".a[data-open] > :has(> i)",
      ".a:hover > :has(> i)",
      ".a:has(> i) > b",
    ]) {
      expect(askParentsFirst(selector)).toBe(selector);
    }
  });
});

test("the plugin applies each rewrite", () => {
  const rule = {
    selector:
      ":is(.\\*\\:size-4 > *), .u:is(:where(.g):has(x) *), :is(.p > *):has(i)",
  };
  hasDescendants().Rule(rule);
  expect(rule.selector).toBe(
    ".\\*\\:size-4 > *, :where(.g):has(x) .u, :is(.p > *):has(i)"
  );
});
