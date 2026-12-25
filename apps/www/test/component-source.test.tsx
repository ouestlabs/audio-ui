import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps } from "react";
import { ComponentSource } from "@/components/code/source/component-source";

/**
 * The code of an example, read from the registry in the style chosen. The
 * network is held: each request waits for the test to answer it.
 */

const DID_NOT_LOAD = "The code did not load.";

/** The requests not answered yet, by style. */
let waiting: { answer: () => void; refuse: () => void; style: string }[];
/** What the bar outside the code was given to copy, the last at the end. */
let reported: (string | undefined)[];
let restore: () => void;

const onCode = (code?: string) => {
  reported.push(code);
};

beforeEach(() => {
  waiting = [];
  reported = [];
  const fetched = spyOn(globalThis, "fetch").mockImplementation(((
    input: string
  ) => {
    const style = input.split("/").at(-2) ?? "";
    const { promise, reject, resolve } = Promise.withResolvers<Response>();
    waiting.push({
      answer: () =>
        resolve(
          Response.json({
            files: [{ content: `export const look = "${style}";` }],
          })
        ),
      refuse: () => reject(new TypeError("Failed to fetch")),
      style,
    });
    return promise;
  }) as unknown as typeof fetch);
  restore = () => fetched.mockRestore();
});

afterEach(() => restore());

/** An item of its own to each test: what one read is kept for the next reader. */
let items = 0;

function show(props: Partial<ComponentProps<typeof ComponentSource>> = {}) {
  items += 1;
  const name = `example-${items}`;
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const source = (styleName: string) => (
    <QueryClientProvider client={client}>
      <ComponentSource
        name={name}
        onCode={onCode}
        showCopyButton={false}
        styleName={styleName}
        {...props}
      />
    </QueryClientProvider>
  );
  const view = render(source("ui-sdk-nova"));
  return {
    code: () => view.container.querySelector("pre code")?.textContent,
    copied: () => reported.at(-1),
    empty: () => view.container.firstChild === null,
    inStyle: (styleName: string) => view.rerender(source(styleName)),
  };
}

/** Answers, or refuses, the request made for a style. */
async function settle(style: string, how: "answer" | "refuse") {
  await waitFor(() =>
    expect(waiting.map((each) => each.style)).toContain(style)
  );
  const [request] = waiting.splice(
    waiting.findIndex((each) => each.style === style),
    1
  );
  await act(async () => {
    request?.[how]();
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
}

describe("the code of an example", () => {
  test("shows once it is there, and is given to the bar that copies it", async () => {
    const at = show();
    expect(at.code()).toBeUndefined();
    await settle("ui-sdk-nova", "answer");
    expect(at.code()).toContain('look = "ui-sdk-nova"');
    expect(at.copied()).toContain('look = "ui-sdk-nova"');
  });

  test("in a panel not opened yet is read, and not drawn", async () => {
    const at = show({ hidden: true });
    await settle("ui-sdk-nova", "answer");
    expect(at.empty()).toBe(true);
    expect(at.copied()).toContain('look = "ui-sdk-nova"');
  });

  test("stays on screen until the one of another style is there", async () => {
    const at = show();
    await settle("ui-sdk-nova", "answer");
    at.inStyle("ui-sdk-luma");
    expect(at.code()).toContain('look = "ui-sdk-nova"');
    await settle("ui-sdk-luma", "answer");
    expect(at.code()).toContain('look = "ui-sdk-luma"');
    expect(at.copied()).toContain('look = "ui-sdk-luma"');
  });

  test("of another style is never shown for one that did not load", async () => {
    const at = show();
    await settle("ui-sdk-nova", "answer");
    at.inStyle("ui-sdk-luma");
    await settle("ui-sdk-luma", "refuse");
    expect(at.code()).toBeUndefined();
    expect(at.copied()).toBeUndefined();
    screen.getByText(DID_NOT_LOAD);
  });

  test("that did not load is asked for again", async () => {
    const at = show();
    await settle("ui-sdk-nova", "refuse");
    screen.getByText(DID_NOT_LOAD);
    act(() => screen.getByRole("button", { name: "Try again" }).click());
    await settle("ui-sdk-nova", "answer");
    expect(at.code()).toContain('look = "ui-sdk-nova"');
    expect(screen.queryByText(DID_NOT_LOAD)).toBeNull();
  });
});
