import { afterEach, describe, expect, it } from "bun:test";
import "./index";

let host: HTMLElement | undefined;
afterEach(() => {
  host?.remove();
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

describe("the knob as a custom element, its marks", () => {
  it("draws a tick for each of its marks, a label where one is given, and draws them again when they change", async () => {
    host = document.createElement("div");
    document.body.append(host);
    const knob = document.createElement("audio-ui-knob");
    knob.setAttribute("aria-label", "Cutoff");
    knob.setAttribute("marks", "[0, 50, 100]");
    Object.assign(knob, { max: 100, min: 0 });
    host.append(knob);
    await settle();
    const count = (slot: string) =>
      knob.querySelectorAll(`[data-slot="${slot}"]`).length;
    expect(knob.getAttribute("data-marks")).toBe("ticks");
    expect([count("knob-mark-tick"), count("knob-mark-label")]).toStrictEqual([
      3, 0,
    ]);
    // Its own parts are still drawn: the marks are not taken for parts of its own.
    expect(count("knob-control")).toBe(1);

    knob.setAttribute(
      "marks",
      JSON.stringify([
        { label: "Off", value: 0 },
        { label: "On", value: 100 },
      ])
    );
    await settle();
    expect(knob.getAttribute("data-marks")).toBe("labels");
    expect([count("knob-mark-tick"), count("knob-mark-label")]).toStrictEqual([
      2, 2,
    ]);
    expect(
      [...knob.querySelectorAll('[data-slot="knob-mark-label"]')].map(
        (label) => label.textContent
      )
    ).toStrictEqual(["Off", "On"]);

    knob.removeAttribute("marks");
    await settle();
    expect(knob.hasAttribute("data-marks")).toBe(false);
    expect(count("knob-mark-tick")).toBe(0);
  });
});
