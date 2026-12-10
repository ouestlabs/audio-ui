import { describe, expect, test } from "bun:test";
import { DEVICE_LIBRARY } from "@/registry/lib/devices/device-library";

describe("the glyphs of the library's devices", () => {
  test("every device has one, from its description", () => {
    const missing = DEVICE_LIBRARY.filter((entry) => !entry.device.glyph).map(
      (entry) => entry.device.id
    );
    expect(missing).toEqual([]);
  });

  test("no two devices share one", () => {
    const owners = new Map<unknown, string[]>();
    for (const { device } of DEVICE_LIBRARY) {
      owners.set(device.glyph, [
        ...(owners.get(device.glyph) ?? []),
        device.id,
      ]);
    }
    const shared = [...owners.values()].filter((ids) => ids.length > 1);
    expect(shared).toEqual([]);
  });
});
