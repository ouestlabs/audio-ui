import { describe, expect, test } from "bun:test";
import { DEMO_SOURCES } from "@/registry/lib/demo/demo-sound";

describe("DEMO_SOURCES", () => {
  test("names every sound the previews play", () => {
    expect(Object.keys(DEMO_SOURCES).sort()).toEqual([
      "chord",
      "groove",
      "kick",
    ]);
  });

  test("says what each one is and what to listen for", () => {
    for (const [name, source] of Object.entries(DEMO_SOURCES)) {
      expect(source.title.length, name).toBeGreaterThan(2);
      expect(source.about.endsWith("."), name).toBe(true);
      expect(source.about.includes("—"), name).toBe(false);
    }
  });
});
