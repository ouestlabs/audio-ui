import { describe, expect, mock, test } from "bun:test";
import type { ReactElement, ReactNode } from "react";
import { renderToString } from "react-dom/server";

mock.module("@/components/icon-placeholder", () => ({
  IconPlaceholder: () => null,
}));
// A tooltip that renders its content in place, on the server too, as one without a portal does.
mock.module("@/components/ui/tooltip", () => ({
  Tooltip: ({ children }: { children: ReactNode }) => children,
  TooltipContent: ({ children }: { children: ReactNode }) => (
    <span role="tooltip">{children}</span>
  ),
  // Its render, or the button it is: the mock holds for every file of the run, the setting fields' hints among them.
  TooltipTrigger: ({
    children,
    render,
    ...props
  }: {
    children?: ReactNode;
    render?: ReactElement;
  }) =>
    render ?? (
      <button type="button" {...props}>
        {children}
      </button>
    ),
}));

const { HistoryButtons } = await import(
  "@/registry/bases/audio-ui/panels/history-buttons"
);
const { createModelHistory } = await import("@/registry/lib/models/history");

describe("the history buttons on the server", () => {
  test("write no keys of a platform the server cannot know, even where a tooltip renders in place, so the page hydrates", () => {
    const markup = renderToString(
      <HistoryButtons history={createModelHistory()} />
    );
    expect(markup).toContain("Undo");
    expect(markup).not.toContain("Ctrl");
    expect(markup).not.toContain("⌘");
  });
});
