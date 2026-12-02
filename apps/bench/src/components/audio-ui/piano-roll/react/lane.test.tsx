import { afterAll, afterEach, beforeAll, describe, expect, it } from "bun:test";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { Timeline } from "@/components/audio-ui/timeline/react";
import {
  PianoRoll,
  PianoRollKeys,
  PianoRollStrip,
  PianoRollVelocity,
  PianoRollViewport,
} from ".";

afterEach(cleanup);

// No layout here: give the viewport the room the lane's tallest height is half of.
const clientHeight = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  "clientHeight"
);
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => 600,
  });
});
afterAll(() => {
  if (clientHeight) {
    Object.defineProperty(HTMLElement.prototype, "clientHeight", clientHeight);
  }
});

const notes = [{ id: "a", length: 1, pitch: 60, start: 0, velocity: 0.8 }];

function Roll({ onLaneHeightChange }: { onLaneHeightChange?: never }) {
  return (
    <Timeline.Root aria-label="Arrangement" duration={8}>
      <PianoRoll
        aria-label="Melody"
        defaultValue={notes}
        onLaneHeightChange={onLaneHeightChange}
      >
        <PianoRollViewport>
          <PianoRollStrip lead={<PianoRollKeys />}>
            <PianoRollVelocity gridStep={1} />
          </PianoRollStrip>
        </PianoRollViewport>
      </PianoRoll>
    </Timeline.Root>
  );
}

const lane = (view: ReturnType<typeof render>) =>
  view.container.querySelector<HTMLElement>(
    '[data-slot="piano-roll-velocity-lane"]'
  ) as HTMLElement;
const input = (view: ReturnType<typeof render>) =>
  view.getByLabelText("Velocity lane height");

describe("the velocity lane's height in React", () => {
  it("starts at its default and names its handle", () => {
    const view = render(<Roll />);
    expect(lane(view).style.height).toBe("56px");
    expect(input(view).getAttribute("type")).toBe("range");
    expect(input(view).getAttribute("min")).toBe("32");
  });

  it("grows with Up and shrinks with Down on the handle's input", () => {
    const view = render(<Roll />);
    fireEvent.keyDown(input(view), { key: "ArrowUp" });
    expect(lane(view).style.height).toBe("64px");
    fireEvent.keyDown(input(view), { key: "ArrowDown" });
    fireEvent.keyDown(input(view), { key: "ArrowDown" });
    expect(lane(view).style.height).toBe("48px");
    expect(Number(input(view).getAttribute("value"))).toBe(48);
  });

  it("never gets shorter than its minimum", () => {
    const view = render(<Roll />);
    fireEvent.keyDown(input(view), { key: "Home" });
    fireEvent.keyDown(input(view), { key: "ArrowDown" });
    expect(lane(view).style.height).toBe("32px");
  });

  it("goes back to its default on a double click, and the app can refuse a resize", () => {
    const refused: number[] = [];
    const view = render(
      <Roll
        onLaneHeightChange={
          ((
            height: number,
            details: { cancel: () => void; reason: string }
          ) => {
            refused.push(height);
            if (details.reason === "keyboard" && height > 100) {
              details.cancel();
            }
          }) as never
        }
      />
    );
    fireEvent.keyDown(input(view), { key: "End" });
    expect(refused).toStrictEqual([240]);
    expect(lane(view).style.height).toBe("56px");
    fireEvent.keyDown(input(view), { key: "ArrowUp" });
    expect(lane(view).style.height).toBe("64px");
    const handle = view.container.querySelector(
      '[data-slot="piano-roll-velocity-resize-handle"], [data-part="velocity-resize-handle"]'
    ) as Element;
    fireEvent.doubleClick(handle);
    expect(lane(view).style.height).toBe("56px");
  });
});
