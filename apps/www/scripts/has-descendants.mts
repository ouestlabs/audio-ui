/**
 * Rewrites `X:is(G *)`, where G holds a `:has()`, as `G X`: the same
 * elements and the same specificity, written so Chrome can tell what a
 * `:has()` change touches. Tailwind's `group-has-*` variants compile to the
 * first form, and with it any node a page inserted made Chrome style every
 * element of the page again (about 60 ms on a docs page, a dozen times a
 * navigation). The context before X moves into `X:is(context *)`, so the
 * ancestors keep no order between them that the rule did not ask for.
 */

const COMBINATORS = new Set([">", "+", "~"]);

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

/** Each `:is(G *)` at the top of a compound whose G holds a `:has()`: where it starts and ends, and G. One inside `:not()` is not at the top. */
function hasAncestorsOf(compound: string) {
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
      inner.includes(":has(") &&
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
    const found = COMBINATORS.has(word) ? [] : hasAncestorsOf(word);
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

/** A selector list with each `X:is(G *)`, G holding a `:has()`, written as `G X`; any other selector as it was. */
export function rewriteHasDescendants(selector: string): string {
  if (!(selector.includes(":has(") && selector.includes(":is("))) {
    return selector;
  }
  const parts = splitTop(selector, ",");
  const rewritten = parts.map(rewriteComplex);
  const changed = rewritten.some(
    (part, index) => part !== (parts[index] ?? "").trim()
  );
  return changed ? rewritten.join(", ") : selector;
}

/** The PostCSS plugin that applies `rewriteHasDescendants` to every rule. */
export function hasDescendants() {
  return {
    postcssPlugin: "has-descendants",
    Rule(rule: { selector: string }) {
      const next = rewriteHasDescendants(rule.selector);
      if (next !== rule.selector) {
        rule.selector = next;
      }
    },
  };
}
