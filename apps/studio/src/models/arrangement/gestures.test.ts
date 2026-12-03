import { describe, expect, it } from "bun:test";
import { nameField, nameKey } from "./gestures";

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
