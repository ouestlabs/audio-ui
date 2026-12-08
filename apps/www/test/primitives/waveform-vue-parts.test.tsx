import { afterEach, describe, expect, it } from "bun:test";
import { cleanup, render } from "@testing-library/react";
import { createApp, h, ref } from "vue";
import { Waveform as ReactWaveform } from "@/registry/primitives/waveform/react/index.tsx";
import { Waveform as VueWaveform } from "@/registry/primitives/waveform/vue/index.ts";

afterEach(cleanup);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The tags and `data-slot` of each element, in order: the shape of what was drawn. */
const shapeOf = (root: Element) =>
  [root, ...root.querySelectorAll("*")].map(
    (element) =>
      `${element.localName}[${element.getAttribute("data-slot") ?? ""}]`
  );

const channels = [
  Float32Array.from({ length: 64 }, (_, index) => Math.sin(index / 5)),
];

describe("the waveform in Vue and in React, the same", () => {
  it("draws the same elements in the same order", async () => {
    const react = render(
      <ReactWaveform.Root
        aria-label="Take"
        channels={channels}
        defaultValue={30}
        duration={100}
      >
        <ReactWaveform.Control aria-label="Position">
          <ReactWaveform.Wave />
          <ReactWaveform.Playhead />
          <ReactWaveform.Thumb />
          <ReactWaveform.Marker value={50} />
        </ReactWaveform.Control>
        <ReactWaveform.Region defaultValue={[20, 80]} region="loop">
          <ReactWaveform.RegionHandle
            aria-label="Loop start"
            edge="start"
            region="loop"
          />
          <ReactWaveform.RegionHandle
            aria-label="Loop end"
            edge="end"
            region="loop"
          />
        </ReactWaveform.Region>
      </ReactWaveform.Root>
    );
    const expected = shapeOf(react.container.firstElementChild as Element);
    cleanup();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const app = createApp({
      render: () =>
        h(
          VueWaveform.Root,
          { "aria-label": "Take", channels, defaultValue: 30, duration: 100 },
          {
            default: () => [
              h(
                VueWaveform.Control,
                { "aria-label": "Position" },
                {
                  default: () => [
                    h(VueWaveform.Wave),
                    h(VueWaveform.Playhead),
                    h(VueWaveform.Thumb),
                    h(VueWaveform.Marker, { value: 50 }),
                  ],
                }
              ),
              h(
                VueWaveform.Region,
                { defaultValue: [20, 80], region: "loop" },
                {
                  default: () => [
                    h(VueWaveform.RegionHandle, {
                      "aria-label": "Loop start",
                      edge: "start",
                      region: "loop",
                    }),
                    h(VueWaveform.RegionHandle, {
                      "aria-label": "Loop end",
                      edge: "end",
                      region: "loop",
                    }),
                  ],
                }
              ),
            ],
          }
        ),
    });
    app.mount(host);
    await wait(50);
    const drawn = shapeOf(host.firstElementChild as Element);
    app.unmount();
    host.remove();
    expect(drawn).toStrictEqual(expected);
    expect(drawn.length).toBeGreaterThan(8);
  });

  it("names the position input and the two edges of the region", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const app = createApp({
      render: () =>
        h(
          VueWaveform.Root,
          { "aria-label": "Take", duration: 100 },
          {
            default: () => [
              h(VueWaveform.Control, { "aria-label": "Position" }),
              h(
                VueWaveform.Region,
                { defaultValue: [20, 80], region: "loop" },
                {
                  default: () => [
                    h(VueWaveform.RegionHandle, {
                      "aria-label": "Loop start",
                      edge: "start",
                      region: "loop",
                    }),
                    h(VueWaveform.RegionHandle, {
                      "aria-label": "Loop end",
                      edge: "end",
                      region: "loop",
                    }),
                  ],
                }
              ),
            ],
          }
        ),
    });
    app.mount(host);
    await wait(50);
    const names = [...host.querySelectorAll("input")].map((input) =>
      input.getAttribute("aria-label")
    );
    app.unmount();
    host.remove();
    expect(names).toStrictEqual(["Position", "Loop start", "Loop end"]);
  });

  it("draws a region's edge inputs again when its controlled value moves", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const range = ref<[number, number]>([20, 80]);
    const app = createApp({
      render: () =>
        h(
          VueWaveform.Root,
          { "aria-label": "Take", duration: 100 },
          {
            default: () =>
              h(
                VueWaveform.Region,
                { region: "loop", value: [...range.value] },
                {
                  default: () => [
                    h(VueWaveform.RegionHandle, {
                      "aria-label": "Loop start",
                      edge: "start",
                      region: "loop",
                    }),
                    h(VueWaveform.RegionHandle, {
                      "aria-label": "Loop end",
                      edge: "end",
                      region: "loop",
                    }),
                  ],
                }
              ),
          }
        ),
    });
    app.mount(host);
    await wait(50);
    const start = () =>
      (host.querySelector("input") as HTMLInputElement).getAttribute(
        "aria-valuetext"
      );
    expect(start()).toBe("20%");
    range.value = [30, 80];
    await wait(50);
    expect(start()).toBe("30%");
    app.unmount();
    host.remove();
  });
});
