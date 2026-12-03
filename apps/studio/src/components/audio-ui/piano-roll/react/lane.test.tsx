import { afterEach, describe, expect, it } from "bun:test";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { TimelinePrimitive as Timeline } from "@/components/audio-ui/timeline/react";
import {
  PianoRoll,
  PianoRollKeys,
  PianoRollStrip,
  PianoRollVelocity,
  PianoRollViewport,
} from ".";

afterEach(() => {
  cleanup();
  reasons.length = 0;
  asked.length = 0;
});

const notes = [{ id: "a", length: 1, pitch: 60, start: 0, velocity: 0.8 }];

type Lanes = Record<string, { height: number }>;
type Details = { cancel: () => void; reason: string };

const reasons: string[] = [];
const recordReason = (_: Lanes, details: Details) => {
  reasons.push(details.reason);
};

const asked: number[] = [];
const refuseTall = (lanes: Lanes, details: Details) => {
  asked.push(lanes.velocity.height);
  if (lanes.velocity.height > 60) {
    details.cancel();
  }
};

function Roll({
  onLanesChange,
}: {
  onLanesChange?: (lanes: Lanes, details: Details) => void;
}) {
  return (
    <Timeline.Root aria-label="Arrangement" duration={8}>
      <PianoRoll
        aria-label="Melody"
        defaultValue={notes}
        onLanesChange={onLanesChange as never}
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
const handle = (view: ReturnType<typeof render>) =>
  view.getByLabelText("Resize velocity lane");
const height = (view: ReturnType<typeof render>) => lane(view).style.height;

describe("the velocity lane's height in React", () => {
  it("starts at its default and names its handle", () => {
    const view = render(<Roll />);
    expect(height(view)).toContain("56px");
    expect(handle(view).tagName).toBe("BUTTON");
  });

  it("grows with Up and shrinks with Down, a step at a time, as the keyboard", () => {
    const view = render(<Roll onLanesChange={recordReason} />);
    fireEvent.keyDown(handle(view), { key: "ArrowUp" });
    expect(height(view)).toContain("64px");
    fireEvent.keyDown(handle(view), { key: "ArrowDown" });
    fireEvent.keyDown(handle(view), { key: "ArrowDown" });
    expect(height(view)).toContain("48px");
    expect(reasons).toStrictEqual(["resize-key", "resize-key", "resize-key"]);
  });

  it("moves four steps with Shift, and keeps within its bounds", () => {
    const view = render(<Roll />);
    fireEvent.keyDown(handle(view), { key: "ArrowUp", shiftKey: true });
    expect(height(view)).toContain("88px");
    for (let times = 0; times < 20; times += 1) {
      fireEvent.keyDown(handle(view), { key: "ArrowDown", shiftKey: true });
    }
    expect(height(view)).toContain("32px");
    for (let times = 0; times < 20; times += 1) {
      fireEvent.keyDown(handle(view), { key: "ArrowUp", shiftKey: true });
    }
    expect(height(view)).toContain("240px");
  });

  it("goes back to its default on a double click, and the app can refuse a resize", () => {
    const view = render(<Roll onLanesChange={refuseTall} />);
    fireEvent.keyDown(handle(view), { key: "ArrowUp" });
    expect(asked).toStrictEqual([64]);
    expect(height(view)).toContain("56px");
    fireEvent.keyDown(handle(view), { key: "ArrowDown" });
    expect(height(view)).toContain("48px");
    fireEvent.doubleClick(handle(view));
    expect(height(view)).toContain("56px");
  });
});
