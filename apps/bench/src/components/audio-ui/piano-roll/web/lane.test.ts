import { afterEach, describe, expect, it } from "bun:test";
import "./index";

let host: HTMLElement | undefined;

async function show(height = 56) {
  host = document.createElement("div");
  document.body.append(host);
  const roll = document.createElement("audio-ui-piano-roll");
  roll.setAttribute("aria-label", "Melody");
  Object.assign(roll, {
    defaultValue: [{ id: "a", length: 1, pitch: 60, start: 0 }],
    duration: 8,
  });
  const lane = document.createElement("audio-ui-piano-roll-velocity-lane");
  lane.setAttribute("level", "velocity");
  lane.setAttribute("height", String(height));
  roll.append(lane);
  const asked: { height: number | undefined; level: string; reason: string }[] =
    [];
  roll.addEventListener("laneheightchange", (event: Event) => {
    const { detail } = event as CustomEvent<{
      level: string;
      reason: string;
      value: number | undefined;
    }>;
    asked.push({
      height: detail.value,
      level: detail.level,
      reason: detail.reason,
    });
  });
  host.append(roll);
  await new Promise((resolve) => setTimeout(resolve, 150));
  const input = lane.querySelector<HTMLInputElement>(
    "audio-ui-piano-roll-velocity-resize-handle input"
  );
  return { asked, input, lane };
}

afterEach(() => {
  host?.remove();
});

describe("the velocity lane's height as custom elements", () => {
  it("draws a handle with a named input, and the lane keeps its height", async () => {
    const { input, lane } = await show();
    expect(input?.getAttribute("aria-label")).toBe("Velocity lane height");
    expect(input?.getAttribute("type")).toBe("range");
    expect(lane.style.height).toBe("56px");
  });

  it("asks for a taller lane on Up, and says which lane and why", async () => {
    const { asked, input } = await show();
    input?.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, key: "ArrowUp" })
    );
    expect(asked).toStrictEqual([
      { height: 64, level: "velocity", reason: "keyboard" },
    ]);
  });

  it("asks for a shorter one on Down, and for none below its minimum", async () => {
    const { asked, input } = await show(32);
    input?.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, key: "ArrowDown" })
    );
    expect(asked).toStrictEqual([]);
  });
});
