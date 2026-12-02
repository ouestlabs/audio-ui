import { afterEach, describe, expect, it } from "bun:test";
import "./index";

let host: HTMLElement | undefined;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const peaks = Array.from({ length: 64 }, (_, index) =>
  Math.abs(Math.sin(index / 5))
);

function tag(
  name: string,
  attributes: Record<string, string> = {},
  children: Element[] = []
) {
  const element = document.createElement(name);
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, value);
  }
  element.append(...children);
  return element;
}

async function show() {
  host = document.createElement("div");
  document.body.append(host);
  const control = tag(
    "audio-ui-waveform-control",
    { "aria-label": "Position" },
    [
      tag("audio-ui-waveform-bars", { count: "8" }),
      tag("audio-ui-waveform-canvas"),
      tag("audio-ui-waveform-playhead"),
    ]
  );
  const region = tag("audio-ui-waveform-region", { region: "loop" }, [
    tag("audio-ui-waveform-region-start", {
      "aria-label": "Loop start",
      region: "loop",
    }),
    tag("audio-ui-waveform-region-end", {
      "aria-label": "Loop end",
      region: "loop",
    }),
  ]);
  Object.assign(region, { defaultValue: [20, 80] });
  const root = tag(
    "audio-ui-waveform",
    { "aria-label": "Take", duration: "100", value: "30" },
    [control, region]
  );
  Object.assign(root, { peaks });
  host.append(root);
  await wait(150);
  return { control, region, root };
}

afterEach(() => {
  host?.remove();
});

describe("the waveform as a custom element", () => {
  it("draws a bar for each of count, and a canvas", async () => {
    const { control } = await show();
    expect(control.querySelectorAll("audio-ui-waveform-bar")).toHaveLength(8);
    expect(control.querySelector("canvas")).not.toBeNull();
  });

  it("names the position input and the two edges of the region", async () => {
    const { root } = await show();
    const names = [...root.querySelectorAll("input")].map((input) =>
      input.getAttribute("aria-label")
    );
    expect(names).toStrictEqual(["Position", "Loop start", "Loop end"]);
  });

  it("puts the playhead where the position is", async () => {
    const { root } = await show();
    expect(root.style.getPropertyValue("--waveform-position")).toBe("30%");
  });

  it("reports a key on its input as the waveform's own input event", async () => {
    const { control, root } = await show();
    const seen: { reason: string; value: number }[] = [];
    root.addEventListener("input", (event: Event) => {
      const { detail } = event as CustomEvent<{
        reason: string;
        value: number;
      }>;
      seen.push({ reason: detail.reason, value: detail.value });
    });
    const input = control.querySelector("input");
    input?.focus();
    const key = new KeyboardEvent("keydown", {
      bubbles: true,
      key: "ArrowRight",
    });
    Object.defineProperty(key, "isTrusted", { value: true });
    input?.dispatchEvent(key);
    await wait(30);
    expect(seen).toStrictEqual([{ reason: "keyboard", value: 31 }]);
  });

  it("moves a region edge with the keys, and reports the region", async () => {
    const { region, root } = await show();
    const seen: { edge: string; reason: string }[] = [];
    root.addEventListener("regionchange", (event: Event) => {
      const { detail } = event as CustomEvent<{ edge: string; reason: string }>;
      seen.push({ edge: detail.edge, reason: detail.reason });
    });
    const input = region.querySelector(
      "audio-ui-waveform-region-start input"
    ) as HTMLInputElement;
    input.focus();
    const key = new KeyboardEvent("keydown", {
      bubbles: true,
      key: "ArrowRight",
    });
    Object.defineProperty(key, "isTrusted", { value: true });
    input.dispatchEvent(key);
    await wait(30);
    expect(seen).toStrictEqual([{ edge: "start", reason: "keyboard" }]);
  });
});
