import { afterEach, describe, expect, test } from "bun:test";
import { render } from "@testing-library/react";
import { FpsIndicator } from "@/components/site/fps-indicator";

/** The page's address, as happy-dom takes it: a page on about:blank changes none with the history. */
const goTo = (url: string) =>
  (
    window as unknown as { happyDOM: { setURL: (url: string) => void } }
  ).happyDOM.setURL(url);

/** What it reads: the frame rate, then the longest frame. */
const READING = /^\d+ fps · \d+ ms$/;

afterEach(() => {
  goTo("about:blank");
});

describe("the FPS indicator", () => {
  test("shows nothing in production without ?fps", () => {
    const { container } = render(<FpsIndicator />);
    expect(container.querySelector("[data-fps-indicator]")).toBeNull();
  });

  test("with ?fps, reads the frame rate and the longest frame, out of the accessibility tree", async () => {
    goTo("http://localhost/?fps");
    const { findByText, container } = render(<FpsIndicator />);
    expect(await findByText(READING, {}, { timeout: 3000 })).toBeTruthy();
    const box = container.querySelector("[data-fps-indicator]");
    expect(box?.getAttribute("aria-hidden")).toBe("true");
  });
});
