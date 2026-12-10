import { describe, expect, test } from "bun:test";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useTanStackHighlightedCode } from "@/registry/bases/shared/hooks/use-tanstack-highlighted-code";

/** A line as markup, to read its classes and its text. */
const markupOf = (line: ReactNode) => renderToStaticMarkup(line);

/** A line's text, as a browser reads its markup: in an element, or a line's leading spaces would go. */
const textOf = (line: ReactNode) =>
  new DOMParser().parseFromString(markupOf(<div>{line}</div>), "text/html").body
    .textContent;

describe("useTanStackHighlightedCode", () => {
  test("gives a line of elements for each line of the code, an empty one too, with TanStack Highlight's classes", () => {
    const code = "audio('chime.wav')\n\n  .gain(-6, { at: 2 })\n";
    const { result } = renderHook(() =>
      useTanStackHighlightedCode(code, "javascript")
    );
    expect(result.current).toHaveLength(3);
    expect(result.current.map(textOf)).toEqual([
      "audio('chime.wav')",
      "",
      "  .gain(-6, { at: 2 })",
    ]);
    expect(markupOf(result.current[0])).toContain(
      '<span class="th-token th-function">audio</span>'
    );
    expect(markupOf(result.current[0])).toContain(
      '<span class="th-token th-string">'
    );
    expect(markupOf(result.current[2])).toContain(
      '<span class="th-token th-number">2</span>'
    );
  });

  test("parts a token across the lines it spans, as a comment over two", () => {
    const { result } = renderHook(() =>
      useTanStackHighlightedCode("/* one\ntwo */ x", "ts")
    );
    expect(result.current.map(textOf)).toEqual(["/* one", "two */ x"]);
    for (const line of result.current) {
      expect(markupOf(line)).toContain("th-comment");
    }
  });

  test("shows a language it does not read as plain lines", () => {
    const { result } = renderHook(() =>
      useTanStackHighlightedCode("puts 'hi'\nend", "ruby")
    );
    expect(result.current.map(markupOf)).toEqual([
      "puts &#x27;hi&#x27;",
      "end",
    ]);
  });
});
