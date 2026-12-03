import { describe, expect, it } from "bun:test";
import { changeSettings, choose, chosen, readSettings } from "./search";

describe("a choice of the settings", () => {
  const values = ["log", "mel", "lin"] as const;

  it("is its first value until another is turned on", () => {
    expect(chosen({}, "scale", values)).toBe("log");
    expect(chosen({ "scale.mel": true }, "scale", values)).toBe("mel");
  });

  it("keeps one value in the link, and none for the first", () => {
    let search = changeSettings({}, choose("scale", values, "mel"));
    expect(search.on).toBe("scale.mel");
    search = changeSettings(search, choose("scale", values, "lin"));
    expect(chosen(readSettings(search.on), "scale", values)).toBe("lin");
    expect(search.on).toBe("scale.lin");
    search = changeSettings(search, choose("scale", values, "log"));
    expect(search.on).toBeUndefined();
  });
});
