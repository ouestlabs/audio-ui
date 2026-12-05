import { afterEach, describe, expect, it } from "bun:test";
import { cleanup, render } from "@testing-library/react";
import { createApp, h, ref } from "vue";
import { TimelinePrimitive as ReactTimeline } from "../react";
import { Timeline as VueTimeline } from ".";

afterEach(cleanup);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The tags and `data-slot` of each element, in order: the shape of what was drawn. */
const shapeOf = (root: Element) =>
  [root, ...root.querySelectorAll("*")].map(
    (element) =>
      `${element.localName}[${element.getAttribute("data-slot") ?? ""}]`
  );

const clip = { fadeIn: 1, fadeOut: 1, length: 4, offset: 0, start: 2 };

function reactTimeline() {
  return (
    <ReactTimeline.Root aria-label="Arrangement" duration={16}>
      <ReactTimeline.Viewport>
        <ReactTimeline.Ruler aria-label="Position">
          <ReactTimeline.Mark value={4}>4</ReactTimeline.Mark>
          <ReactTimeline.Region aria-label="Loop" region="loop" value={[4, 12]}>
            <ReactTimeline.RegionHandle
              aria-label="Loop start"
              edge="start"
              region="loop"
            />
            <ReactTimeline.RegionHandle
              aria-label="Loop end"
              edge="end"
              region="loop"
            />
          </ReactTimeline.Region>
          <ReactTimeline.Playhead />
        </ReactTimeline.Ruler>
        <ReactTimeline.Track aria-label="Drums" track="drums">
          <ReactTimeline.TrackHeader>Drums</ReactTimeline.TrackHeader>
          <ReactTimeline.Lane seekable>
            <ReactTimeline.Clip aria-label="Kick" clip="kick" value={clip}>
              <ReactTimeline.ClipHeader clip="kick">
                Kick
              </ReactTimeline.ClipHeader>
              <ReactTimeline.ClipFade clip="kick" edge="in" />
              <ReactTimeline.ClipFade clip="kick" edge="out" />
              <ReactTimeline.ClipHandle
                aria-label="Kick start"
                clip="kick"
                edge="start"
              />
              <ReactTimeline.ClipHandle
                aria-label="Kick end"
                clip="kick"
                edge="end"
              />
              <ReactTimeline.ClipFadeHandle
                aria-label="Fade in"
                clip="kick"
                edge="in"
              />
              <ReactTimeline.ClipFadeHandle
                aria-label="Fade out"
                clip="kick"
                edge="out"
              />
            </ReactTimeline.Clip>
          </ReactTimeline.Lane>
        </ReactTimeline.Track>
      </ReactTimeline.Viewport>
    </ReactTimeline.Root>
  );
}

const vueTimeline = () =>
  h(
    VueTimeline.Root,
    { "aria-label": "Arrangement", duration: 16 },
    {
      default: () =>
        h(
          VueTimeline.Viewport,
          {},
          {
            default: () => [
              h(
                VueTimeline.Ruler,
                { "aria-label": "Position" },
                {
                  default: () => [
                    h(VueTimeline.Mark, { value: 4 }, { default: () => "4" }),
                    h(
                      VueTimeline.Region,
                      { "aria-label": "Loop", region: "loop", value: [4, 12] },
                      {
                        default: () => [
                          h(VueTimeline.RegionHandle, {
                            "aria-label": "Loop start",
                            edge: "start",
                            region: "loop",
                          }),
                          h(VueTimeline.RegionHandle, {
                            "aria-label": "Loop end",
                            edge: "end",
                            region: "loop",
                          }),
                        ],
                      }
                    ),
                    h(VueTimeline.Playhead),
                  ],
                }
              ),
              h(
                VueTimeline.Track,
                { "aria-label": "Drums", track: "drums" },
                {
                  default: () => [
                    h(VueTimeline.TrackHeader, {}, { default: () => "Drums" }),
                    h(
                      VueTimeline.Lane,
                      { seekable: true },
                      {
                        default: () =>
                          h(
                            VueTimeline.Clip,
                            { "aria-label": "Kick", clip: "kick", value: clip },
                            {
                              default: () => [
                                h(
                                  VueTimeline.ClipHeader,
                                  { clip: "kick" },
                                  { default: () => "Kick" }
                                ),
                                h(VueTimeline.ClipFade, {
                                  clip: "kick",
                                  edge: "in",
                                }),
                                h(VueTimeline.ClipFade, {
                                  clip: "kick",
                                  edge: "out",
                                }),
                                h(VueTimeline.ClipHandle, {
                                  "aria-label": "Kick start",
                                  clip: "kick",
                                  edge: "start",
                                }),
                                h(VueTimeline.ClipHandle, {
                                  "aria-label": "Kick end",
                                  clip: "kick",
                                  edge: "end",
                                }),
                                h(VueTimeline.ClipFadeHandle, {
                                  "aria-label": "Fade in",
                                  clip: "kick",
                                  edge: "in",
                                }),
                                h(VueTimeline.ClipFadeHandle, {
                                  "aria-label": "Fade out",
                                  clip: "kick",
                                  edge: "out",
                                }),
                              ],
                            }
                          ),
                      }
                    ),
                  ],
                }
              ),
            ],
          }
        ),
    }
  );

async function drawnInVue() {
  const host = document.createElement("div");
  document.body.append(host);
  const app = createApp({ render: vueTimeline });
  app.mount(host);
  await wait(60);
  return { app, host };
}

describe("the timeline in Vue and in React, the same", () => {
  it("draws the same elements in the same order", async () => {
    const react = render(reactTimeline());
    const expected = shapeOf(react.container.firstElementChild as Element);
    cleanup();
    const { app, host } = await drawnInVue();
    const drawn = shapeOf(host.firstElementChild as Element);
    app.unmount();
    host.remove();
    expect(drawn).toStrictEqual(expected);
    expect(drawn.length).toBeGreaterThan(30);
  });

  it("names every native input the way React does", async () => {
    const react = render(reactTimeline());
    const names = (root: Element) =>
      [...root.querySelectorAll("input")].map((input) =>
        input.getAttribute("aria-label")
      );
    const expected = names(react.container);
    cleanup();
    const { app, host } = await drawnInVue();
    const drawn = names(host);
    app.unmount();
    host.remove();
    expect(drawn).toStrictEqual(expected);
    expect(drawn).toContain("Kick start");
    expect(drawn).toContain("Loop end");
  });

  it("draws a region's handles anew when the region is given another value, as React does", async () => {
    const loop = ref<[number, number]>([4, 12]);
    const host = document.createElement("div");
    document.body.append(host);
    const app = createApp({
      render: () =>
        h(
          VueTimeline.Root,
          { "aria-label": "Arrangement", duration: 16 },
          {
            default: () =>
              h(
                VueTimeline.Ruler,
                { "aria-label": "Position" },
                {
                  default: () =>
                    h(
                      VueTimeline.Region,
                      {
                        "aria-label": "Loop",
                        region: "loop",
                        value: loop.value,
                      },
                      {
                        default: () =>
                          h(VueTimeline.RegionHandle, {
                            "aria-label": "Loop end",
                            edge: "end",
                            region: "loop",
                          }),
                      }
                    ),
                }
              ),
          }
        ),
    });
    app.mount(host);
    await wait(60);
    const said = () =>
      host
        .querySelector('input[aria-label="Loop end"]')
        ?.getAttribute("aria-valuetext");
    const before = said();
    loop.value = [4, 8];
    await wait(60);
    const after = said();
    app.unmount();
    host.remove();
    expect(before).toBe("12");
    expect(after).toBe("8");
  });

  it("draws a fade's two paths, as React does", async () => {
    const { app, host } = await drawnInVue();
    const paths = [
      ...host.querySelectorAll('[data-slot="timeline-clip-fade-in"] path'),
    ];
    app.unmount();
    host.remove();
    expect(paths).toHaveLength(2);
    expect(paths[0]?.getAttribute("d")?.endsWith("Z")).toBe(true);
    expect(paths[1]?.getAttribute("stroke-width")).toBe("1.5");
    expect(paths[1]?.getAttribute("vector-effect")).toBe("non-scaling-stroke");
  });
});
