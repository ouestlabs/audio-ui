import { describe, expect, it } from "bun:test";
import {
  changeSettings,
  choiceOn,
  choose,
  chosen,
  nameOfSetting,
  readSettings,
  settingValueOf,
} from "./search";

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

  it("reads a value the page learns as it runs, a name with a comma kept whole in the link", () => {
    const name = "Port 1, 50% velocity";
    const choices = ["off", "all", settingValueOf(name)];
    const search = changeSettings(
      {},
      choose("midi", choices, choices[2] ?? "")
    );
    const settings = readSettings(search.on);
    expect(Object.keys(settings)).toHaveLength(1);
    expect(nameOfSetting(choiceOn(settings, "midi") ?? "")).toBe(name);
    expect(choiceOn({}, "midi")).toBeUndefined();
    expect(nameOfSetting(settingValueOf("%2C"))).toBe("%2C");
  });
});
