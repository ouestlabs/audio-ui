/**
 * Three rewrites of the selectors Tailwind compiles, each matching the same
 * elements with the same specificity, written so Chrome styles a page faster.
 *
 * `X:is(G *)`, where G holds a `:has()` or an attribute in a `:where()`,
 * becomes `G X`, so Chrome can tell what a change of G touches. Tailwind's
 * `group-has-*` variants compile to the first form, and with it any node a page
 * inserted made Chrome style every element of the page again (about 60 ms on a
 * docs page, a dozen times a navigation). shadcn's style asks a command's item
 * for `:where([data-selected="true"])` the same way, and with it any element
 * whose `data-selected` changed had all it holds styled again: a clip pressed,
 * say. The context before X moves into `X:is(context *)`, so the ancestors keep
 * no order between them that the rule did not ask for.
 *
 * `:is(G *)` and `:is(G > *)` in a selector's first compound become `G X` and
 * `G > X`. Tailwind's `*:` and `**:` variants compile to the first form, which
 * Chrome matches on every element by walking up its ancestors, where it skips
 * the second at once when no ancestor can match: on the audio editor, the
 * restyle of the waveform took 42% less.
 *
 * `G > :has(…)`, whose `:has()` nothing narrows but its parent, becomes
 * `:is(G > *):has(…)`. Chrome reads a compound before the ancestors it asks
 * for, so the first form asks the `:has()` of every element of the page and
 * marks each: from then on, a change any `:has()` could see styles them all
 * again. shadcn's button group asks its last child so, and a note pressed on
 * the piano roll had every key and every row styled again.
 */

// What makes Chrome style all an element holds when it stands in the G of `X:is(G *)`: a `:has()`, or an attribute alone in a `:where()`.
const WIDE = /:has\(|:where\(\[/;
const COMBINATORS = new Set([">", "+", "~"]);
// A `:has()`, or a `:not()` that holds one first.
const HAS = /^:(?:not\(:)?has\(/;
const NAME = /[a-z]/i;
// ` > *` or ` *` closing a selector: its subject is any child, or any descendant, of what comes before.
const CHILD_OF_ANY = /\s*>\s*\*$/;
const DESCENDANT_OF_ANY = /(?<![>+~\s])\s+\*$/;

/** The characters of a selector outside quotes and escapes, each with how deep in parentheses and brackets it stands. */
function* structure(text: string) {
  let depth = 0;
  let quote: string | null = null;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index] ?? "";
    if (char === "\\") {
      index += 1;
    } else if (quote) {
      quote = char === quote ? null : quote;
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === "(" || char === "[") {
      yield { char, depth, index };
      depth += 1;
    } else if (char === ")" || char === "]") {
      depth -= 1;
      yield { char, depth, index };
    } else {
      yield { char, depth, index };
    }
  }
}

/** Splits `text` at `separator` where it stands outside parentheses, brackets and quotes. */
function splitTop(text: string, separator: string): string[] {
  const parts: string[] = [];
  let start = 0;
  for (const { char, depth, index } of structure(text)) {
    if (depth === 0 && char === separator) {
      parts.push(text.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(text.slice(start));
  return parts;
}

/** Where the parenthesis opened at `open` closes, or -1. */
function closingOf(text: string, open: number): number {
  let opened: number | undefined;
  for (const { char, depth, index } of structure(text)) {
    if (index === open) {
      opened = depth;
    } else if (opened !== undefined && char === ")" && depth === opened) {
      return index;
    }
  }
  return -1;
}

/** Each `:is(G *)` at the top of a compound whose G is one of `WIDE`: where it starts and ends, and G. One inside `:not()` is not at the top. */
function wideAncestorsOf(compound: string) {
  const found: { end: number; group: string; start: number }[] = [];
  for (const { char, depth, index } of structure(compound)) {
    if (!(depth === 0 && char === ":" && compound.startsWith(":is(", index))) {
      continue;
    }
    const end = closingOf(compound, index + 3);
    const inner = compound.slice(index + 4, end).trim();
    if (
      end !== -1 &&
      splitTop(inner, ",").length === 1 &&
      WIDE.test(inner) &&
      inner.endsWith(" *")
    ) {
      found.push({ end, group: inner.slice(0, -2).trim(), start: index });
    }
  }
  return found;
}

/** `compound` with `:is(context *)` added, before its pseudo-element if it has one. */
function withContext(compound: string, before: string[]): string {
  if (before.length === 0) {
    return compound;
  }
  const last = before.at(-1) ?? "";
  const combinator = COMBINATORS.has(last) ? ` ${last} ` : " ";
  const context = `:is(${(COMBINATORS.has(last) ? before.slice(0, -1) : before).join(" ")}${combinator}*)`;
  const pseudo = compound.indexOf("::");
  return pseudo === -1
    ? `${compound}${context}`
    : `${compound.slice(0, pseudo)}${context}${compound.slice(pseudo)}`;
}

/** One complex selector, rewritten when one of its compounds asks for an ancestor through `:is(G *)`. */
function rewriteComplex(complex: string): string {
  const words = splitTop(complex.trim(), " ").filter(Boolean);
  for (const [index, word] of words.entries()) {
    const found = COMBINATORS.has(word) ? [] : wideAncestorsOf(word);
    // Two such ancestors in one compound have no order between them that a list of descendants could keep.
    if (found.length !== 1) {
      continue;
    }
    const [{ end, group, start }] = found;
    const compound = word.slice(0, start) + word.slice(end + 1) || "*";
    return [
      group,
      withContext(compound, words.slice(0, index)),
      ...words.slice(index + 1),
    ].join(" ");
  }
  return complex.trim();
}

/** Each `:is()` at the top of `compound` with one argument: where it opens and closes, and the argument. */
function topIsOf(compound: string) {
  const found: { argument: string; end: number; start: number }[] = [];
  for (const { char, depth, index } of structure(compound)) {
    if (!(depth === 0 && char === ":" && compound.startsWith(":is(", index))) {
      continue;
    }
    const end = closingOf(compound, index + 3);
    const argument = compound.slice(index + 4, end);
    if (end !== -1 && splitTop(argument, ",").length === 1) {
      found.push({ argument, end, start: index });
    }
  }
  return found;
}

/** One complex selector, with the `:is(G *)` or `:is(G > *)` of its first compound written before it, once the ones inside are. */
function flattenAncestor(complex: string): string {
  const [first = "", ...rest] = splitTop(complex.trim(), " ").filter(Boolean);
  if (COMBINATORS.has(first)) {
    return complex.trim();
  }
  const ancestors = topIsOf(first).flatMap((found) => {
    const inner = flattenAncestor(found.argument);
    const child = CHILD_OF_ANY.test(inner);
    return child || DESCENDANT_OF_ANY.test(inner)
      ? [{ ...found, child, inner }]
      : [];
  });
  // Two such ancestors in one compound have no order between them that a list of descendants could keep.
  if (ancestors.length !== 1) {
    return complex.trim();
  }
  const [{ child, end, inner, start }] = ancestors;
  const group = inner.replace(child ? CHILD_OF_ANY : DESCENDANT_OF_ANY, "");
  const compound = first.slice(0, start) + first.slice(end + 1) || "*";
  return [group, ...(child ? [">"] : []), compound, ...rest].join(" ");
}

/** A selector list with the `:is(G *)` or `:is(G > *)` of each selector's first compound written as `G X` or `G > X`; any other selector as it was. */
export function flattenAncestors(selector: string): string {
  if (!selector.includes(":is(")) {
    return selector;
  }
  const parts = splitTop(selector, ",");
  const flattened = parts.map(flattenAncestor);
  const changed = flattened.some(
    (part, index) => part !== (parts[index] ?? "").trim()
  );
  return changed ? flattened.join(", ") : selector;
}

/** A selector list with each `X:is(G *)`, G holding a `:has()` or an attribute in a `:where()`, written as `G X`; any other selector as it was. */
export function rewriteHasDescendants(selector: string): string {
  if (!(selector.includes(":is(") && WIDE.test(selector))) {
    return selector;
  }
  const parts = splitTop(selector, ",");
  const rewritten = parts.map(rewriteComplex);
  const changed = rewritten.some(
    (part, index) => part !== (parts[index] ?? "").trim()
  );
  return changed ? rewritten.join(", ") : selector;
}

/** Where the first `:has()` at the top of `compound` starts, when no class, id or element name before it narrows the elements it is asked of; or -1. */
function wideHasOf(compound: string): number {
  for (const { char, depth, index } of structure(compound)) {
    if (depth > 0) {
      continue;
    }
    if (HAS.test(compound.slice(index))) {
      return index;
    }
    if (char === "." || char === "#" || (index === 0 && NAME.test(char))) {
      return -1;
    }
    // `:where(.g)` and `:is(.a > *)` narrow too.
    if (
      char === "(" &&
      compound.slice(index, closingOf(compound, index)).includes(".")
    ) {
      return -1;
    }
  }
  return -1;
}

/** Whether a selector asks for classes and element names alone: a change of an attribute or a state touches none of it. */
const isPlain = (selector: string) =>
  [...structure(selector)].every(({ char }) => !"[:".includes(char));

/** A complex selector with a space on each side of its combinators: a build's minifier takes them off. */
const spacedOut = (complex: string) =>
  [...structure(complex)].reduceRight(
    (text, { char, depth, index }) =>
      depth === 0 && COMBINATORS.has(char)
        ? `${text.slice(0, index)} ${char} ${text.slice(index + 1)}`
        : text,
    complex
  );

/** One complex selector, with the parent of a compound that asks a `:has()` of any element asked first. */
function askParentFirst(complex: string): string {
  const words = splitTop(spacedOut(complex), " ").filter(Boolean);
  const [only = ""] = words;
  // A list that nesting left in one `:is()`: each of its selectors on its own.
  if (words.length === 1 && only.startsWith(":is(")) {
    const end = closingOf(only, 3);
    const inner = splitTop(only.slice(4, end), ",").map(askParentFirst);
    return `:is(${inner.join(", ")})${only.slice(end + 1)}`;
  }
  for (const [index, word] of words.entries()) {
    const at = COMBINATORS.has(word) ? -1 : wideHasOf(word);
    const group = words.slice(0, index - 1).join(" ");
    if (at === -1 || words[index - 1] !== ">" || !(group && isPlain(group))) {
      continue;
    }
    return [
      `${word.slice(0, at)}:is(${group} > *)${word.slice(at)}`,
      ...words.slice(index + 1),
    ].join(" ");
  }
  return complex.trim();
}

/** A selector list with each `G > :has(…)`, G of classes alone, written as `:is(G > *):has(…)`; any other selector as it was. */
export function askParentsFirst(selector: string): string {
  if (!(selector.includes(":has(") && selector.includes(">"))) {
    return selector;
  }
  const parts = splitTop(selector, ",");
  const rewritten = parts.map(askParentFirst);
  const changed = rewritten.some(
    (part, index) =>
      part.replaceAll(/\s/g, "") !== (parts[index] ?? "").replaceAll(/\s/g, "")
  );
  return changed ? rewritten.join(", ") : selector;
}

/** The PostCSS plugin that applies `rewriteHasDescendants`, `flattenAncestors`, then `askParentsFirst`, to every rule. */
export function hasDescendants() {
  return {
    postcssPlugin: "has-descendants",
    Rule(rule: { selector: string }) {
      const next = askParentsFirst(
        flattenAncestors(rewriteHasDescendants(rule.selector))
      );
      if (next !== rule.selector) {
        rule.selector = next;
      }
    },
  };
}
