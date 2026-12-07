import { afterEach, describe, expect, it } from "bun:test";
import "./index";

let host: HTMLElement | undefined;

async function show() {
  host = document.createElement("div");
  document.body.append(host);
  const roll = document.createElement("audio-ui-piano-roll");
  roll.setAttribute("aria-label", "Melody");
  roll.setAttribute("velocity", "");
  Object.assign(roll, {
    defaultValue: [{ id: "a", length: 1, pitch: 60, start: 0 }],
    duration: 8,
  });
  const asked: { height: number; reason: string }[] = [];
  roll.addEventListener("laneschange", (event: Event) => {
    const { detail } = event as CustomEvent<{
      reason: string;
      value: Record<string, { height: number }>;
    }>;
    asked.push({
      height: detail.value.velocity.height,
      reason: detail.reason,
    });
  });
  host.append(roll);
  await new Promise((resolve) => setTimeout(resolve, 200));
  const lane = roll.querySelector<HTMLElement>(
    "audio-ui-piano-roll-velocity-lane"
  ) as HTMLElement;
  const handle = roll.querySelector<HTMLElement>(
    "audio-ui-piano-roll-velocity-resize-handle"
  ) as HTMLElement;
  return { asked, handle, lane };
}

const press = (target: HTMLElement, key: string, init = {}) =>
  target.dispatchEvent(
    new KeyboardEvent("keydown", { bubbles: true, key, ...init })
  );

afterEach(() => {
  host?.remove();
});

describe("the velocity lane's height as custom elements", () => {
  it("draws a handle that is named and takes the focus, over a lane of its default height", async () => {
    const { handle, lane } = await show();
    expect(handle.getAttribute("aria-label")).toBe("Resize velocity lane");
    expect(handle.getAttribute("tabindex")).toBe("0");
    expect(lane.style.height).toContain("56px");
  });

  it("asks for a taller lane on Up, and says why", async () => {
    const { asked, handle, lane } = await show();
    press(handle, "ArrowUp");
    expect(asked).toStrictEqual([{ height: 64, reason: "resize-key" }]);
    expect(lane.style.height).toContain("64px");
  });

  it("asks for none below its minimum", async () => {
    const { asked, handle } = await show();
    for (let times = 0; times < 4; times += 1) {
      press(handle, "ArrowDown", { shiftKey: true });
    }
    expect(asked.at(-1)?.height).toBe(32);
    const count = asked.length;
    press(handle, "ArrowDown", { shiftKey: true });
    expect(asked).toHaveLength(count);
  });
});
