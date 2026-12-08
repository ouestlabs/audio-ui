import {
  createHighlighter,
  type HighlightElementNode,
  type HighlightRenderNode,
  renderTokens,
} from "@tanstack/highlight/core";
import { css } from "@tanstack/highlight/languages/css";
import { diff } from "@tanstack/highlight/languages/diff";
import { html } from "@tanstack/highlight/languages/html";
import { js } from "@tanstack/highlight/languages/js";
import { json } from "@tanstack/highlight/languages/json";
import { jsx } from "@tanstack/highlight/languages/jsx";
import { markdown } from "@tanstack/highlight/languages/markdown";
import { plaintext } from "@tanstack/highlight/languages/plaintext";
import { python } from "@tanstack/highlight/languages/python";
import { shell } from "@tanstack/highlight/languages/shell";
import { sql } from "@tanstack/highlight/languages/sql";
import { ts } from "@tanstack/highlight/languages/ts";
import { tsx } from "@tanstack/highlight/languages/tsx";
import { yaml } from "@tanstack/highlight/languages/yaml";
import { createElement, type ReactNode, useMemo } from "react";

/**
 * The languages it reads, those of shadcn's `useHighlightedCode`, by their
 * names and aliases (`javascript`, `bash`, `yml`…); any other shows plain.
 * Add the ones you need: each weighs a few kilobytes, read at once.
 */
const highlighter = createHighlighter({
  languages: [
    css,
    diff,
    html,
    js,
    json,
    jsx,
    markdown,
    plaintext,
    python,
    shell,
    sql,
    ts,
    tsx,
    yaml,
  ],
});

const isElement = (node: HighlightRenderNode): node is HighlightElementNode =>
  node.type === "element";

/** The highlighter's nodes as elements, each keyed by where its text starts in its line. */
function elementsOf(
  nodes: readonly HighlightRenderNode[],
  start: number
): { elements: ReactNode[]; end: number } {
  const elements: ReactNode[] = [];
  let offset = start;
  for (const node of nodes) {
    if (node.type === "text") {
      elements.push(node.value);
      offset += node.value.length;
      continue;
    }
    const inner = elementsOf(node.children, offset);
    elements.push(
      createElement(
        "span",
        { className: node.classNames.join(" "), key: offset },
        inner.elements
      )
    );
    offset = inner.end;
  }
  return { elements, end: offset };
}

/**
 * The lines of `value` highlighted in `language` by TanStack Highlight, an
 * element each, for a code block's lines: what shadcn's `useHighlightedCode`
 * gives, by the same call, but at once, with no grammar to load, so the
 * first render is highlighted, on the server too. Its colors are classes
 * (`th-keyword`) over the `--th-*` variables this item adds, GitHub's light
 * and dark.
 */
export function useTanStackHighlightedCode(
  value: string,
  language: string
): ReactNode[] {
  // A trailing newline would render as an extra empty line.
  const code = value.endsWith("\n") ? value.slice(0, -1) : value;
  return useMemo(() => {
    const { tokens } = highlighter.tokenize(code, { lang: language });
    return renderTokens(tokens, { lineNumbers: true })
      .filter(isElement)
      .map((line) => elementsOf(line.children, 0).elements);
  }, [code, language]);
}
