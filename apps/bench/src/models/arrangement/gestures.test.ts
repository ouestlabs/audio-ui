import { describe, expect, it } from "bun:test";
import {
  fadeCurveKeyDown,
  fadeCurveView,
  nameField,
  nameKey,
  shapeAt,
} from "./gestures";

describe("the fade curve's shape from a height", () => {
  it("is slow low, linear in the middle and fast high", () => {
    expect(shapeAt(0.05)).toBe("slow");
    expect(shapeAt(0.5)).toBe("linear");
    expect(shapeAt(0.95)).toBe("fast");
  });

  it("holds the middle between the shapes", () => {
    expect(shapeAt(0.4)).toBe("linear");
    expect(shapeAt(0.6)).toBe("linear");
    expect(shapeAt(0.7)).toBe("fast");
    expect(shapeAt(0.3)).toBe("slow");
  });
});

describe("the fade curve's handle", () => {
  it("reads its shape as a slider of three, named by the shape", () => {
    const { attrs } = fadeCurveView("in", "fast");
    expect(attrs["aria-valuenow"]).toBe("2");
    expect(attrs["aria-valuetext"]).toBe("Fast");
    expect(attrs.role).toBe("slider");
  });

  it("sits half way along the fade, from the side it belongs to", () => {
    expect(Object.keys(fadeCurveView("in", "linear").style)).toContain(
      "inset-inline-start"
    );
    expect(Object.keys(fadeCurveView("out", "linear").style)).toContain(
      "inset-inline-end"
    );
  });

  it("sits higher for a fast fade than for a slow one", () => {
    const top = (shape: "fast" | "slow") =>
      fadeCurveView("in", shape).style.top;
    expect(top("fast")).not.toBe(top("slow"));
  });

  it("steps with the arrows, jumps with Home and End, and says who", () => {
    const told: string[] = [];
    const press = (key: string, shape: "fast" | "linear" | "slow") =>
      fadeCurveKeyDown(
        new KeyboardEvent("keydown", { key }),
        shape,
        (next, details) => told.push(`${next} ${details.source}`)
      );
    press("ArrowUp", "linear");
    press("ArrowDown", "linear");
    press("Home", "linear");
    press("End", "linear");
    press("ArrowUp", "fast");
    press("q", "linear");
    expect(told).toStrictEqual([
      "fast keyboard",
      "slow keyboard",
      "slow keyboard",
      "fast keyboard",
    ]);
  });
});

describe("the marker name field", () => {
  it("keeps on Enter and gives up on Escape", () => {
    expect(nameKey("Enter")).toBe("keep");
    expect(nameKey("Escape")).toBe("cancel");
    expect(nameKey("a")).toBeUndefined();
  });

  it("calls done once, with the name or none", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const told: (string | undefined)[] = [];
    const input = nameField(host, "Verse", (name) => told.push(name));
    expect(input.value).toBe("Verse");
    input.value = "Refrain";
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    input.dispatchEvent(new Event("blur"));
    expect(told).toStrictEqual(["Refrain"]);
    host.remove();
  });
});
