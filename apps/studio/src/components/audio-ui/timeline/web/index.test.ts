import { afterEach, describe, expect, it } from "bun:test";
import "./index";

let host: HTMLElement | undefined;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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
  const region = tag(
    "audio-ui-timeline-region",
    { "aria-label": "Loop", region: "loop" },
    [
      tag("audio-ui-timeline-region-start", {
        "aria-label": "Loop start",
        region: "loop",
      }),
      tag("audio-ui-timeline-region-end", {
        "aria-label": "Loop end",
        region: "loop",
      }),
    ]
  );
  Object.assign(region, { value: [4, 12] });
  const ruler = tag("audio-ui-timeline-ruler", { "aria-label": "Position" }, [
    tag("audio-ui-timeline-mark", { value: "4" }),
    region,
    tag("audio-ui-timeline-playhead"),
  ]);
  const clip = tag(
    "audio-ui-timeline-clip",
    { "aria-label": "Kick", clip: "kick" },
    [
      tag("audio-ui-timeline-clip-header", { clip: "kick" }),
      tag("audio-ui-timeline-clip-fade-in", { clip: "kick" }),
      tag("audio-ui-timeline-clip-fade-out", { clip: "kick" }),
      tag("audio-ui-timeline-clip-trim-start", {
        "aria-label": "Kick start",
        clip: "kick",
      }),
      tag("audio-ui-timeline-clip-trim-end", {
        "aria-label": "Kick end",
        clip: "kick",
      }),
      tag("audio-ui-timeline-clip-fade-in-handle", {
        "aria-label": "Fade in",
        clip: "kick",
      }),
      tag("audio-ui-timeline-clip-fade-out-handle", {
        "aria-label": "Fade out",
        clip: "kick",
      }),
    ]
  );
  Object.assign(clip, {
    value: { fadeIn: 1, fadeOut: 1, length: 4, offset: 0, start: 2 },
  });
  const lane = tag("audio-ui-timeline-lane", { seekable: "" }, [clip]);
  const track = tag(
    "audio-ui-timeline-track",
    { "aria-label": "Drums", track: "drums" },
    [tag("audio-ui-timeline-track-header"), lane]
  );
  const root = tag(
    "audio-ui-timeline",
    { "aria-label": "Arrangement", duration: "16" },
    [tag("audio-ui-timeline-viewport", {}, [ruler, track])]
  );
  host.append(root);
  await wait(200);
  return { clip, region, root, ruler };
}

afterEach(() => {
  host?.remove();
});

describe("the timeline as a custom element", () => {
  it("gives each part its native input, named as React names them", async () => {
    const { root } = await show();
    const names = [...root.querySelectorAll("input")]
      .map((input) => input.getAttribute("aria-label"))
      .sort();
    expect(names).toStrictEqual(
      [
        "Position",
        "Loop",
        "Loop start",
        "Loop end",
        "Kick",
        "Kick start",
        "Kick end",
        "Fade in",
        "Fade out",
      ].sort()
    );
  });

  it("draws a fade's shade and curve", async () => {
    const { clip } = await show();
    const paths = clip.querySelectorAll(
      "audio-ui-timeline-clip-fade-in svg path"
    );
    expect(paths).toHaveLength(2);
    expect(paths[0]?.getAttribute("d")?.endsWith("Z")).toBe(true);
    expect(paths[1]?.getAttribute("d")?.startsWith("M")).toBe(true);
    expect(paths[1]?.getAttribute("stroke-width")).toBe("1.5");
  });

  it("names a mark by its value", async () => {
    const { ruler } = await show();
    expect(
      ruler.querySelector("audio-ui-timeline-mark")?.getAttribute("mark")
    ).toBe("4");
  });

  it("reports a key on the ruler as the timeline's own input event", async () => {
    const { root, ruler } = await show();
    const seen: { reason: string; value: number }[] = [];
    root.addEventListener("input", (event: Event) => {
      const { detail } = event as CustomEvent<{
        reason: string;
        value: number;
      }>;
      seen.push({ reason: detail.reason, value: detail.value });
    });
    const input = ruler.querySelector(
      "audio-ui-timeline-ruler-input input"
    ) as HTMLInputElement;
    input.focus();
    const key = new KeyboardEvent("keydown", {
      bubbles: true,
      key: "ArrowRight",
    });
    Object.defineProperty(key, "isTrusted", { value: true });
    input.dispatchEvent(key);
    await wait(30);
    expect(seen).toStrictEqual([{ reason: "keyboard", value: 0.16 }]);
  });

  it("reports a region's edge moved by a key", async () => {
    const { region, root } = await show();
    const seen: { reason: string }[] = [];
    root.addEventListener("regionchange", (event: Event) => {
      const { detail } = event as CustomEvent<{ reason: string }>;
      seen.push({ reason: detail.reason });
    });
    const input = region.querySelector(
      "audio-ui-timeline-region-start-input input"
    ) as HTMLInputElement;
    input.focus();
    const key = new KeyboardEvent("keydown", {
      bubbles: true,
      key: "ArrowRight",
    });
    Object.defineProperty(key, "isTrusted", { value: true });
    input.dispatchEvent(key);
    await wait(30);
    expect(seen).toStrictEqual([{ reason: "keyboard" }]);
  });
});
