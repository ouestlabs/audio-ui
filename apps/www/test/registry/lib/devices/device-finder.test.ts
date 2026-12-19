import { describe, expect, test } from "bun:test";
import { polySynthDevice } from "@/registry/bases/devices/poly-synth/device";
import { createPolySynthEngine } from "@/registry/bases/devices/poly-synth/engine";
import { reverbDevice } from "@/registry/bases/devices/reverb/device";
import { createReverbEngine } from "@/registry/bases/devices/reverb/engine";
import { deviceFinder, playableDevice } from "@/registry/lib/devices/rack";

describe("deviceFinder", () => {
  const find = deviceFinder([
    playableDevice(polySynthDevice, createPolySynthEngine),
    playableDevice(reverbDevice, createReverbEngine),
  ]);

  test("finds each device it is given by the id a track device stores", () => {
    expect(find(polySynthDevice.id)?.device.id).toBe(polySynthDevice.id);
    expect(find(reverbDevice.id)?.create).toBe(
      createReverbEngine as unknown as NonNullable<
        ReturnType<typeof find>
      >["create"]
    );
  });

  test("finds none of the others", () => {
    expect(find("audioui.compressor")).toBeUndefined();
    expect(deviceFinder([])(polySynthDevice.id)).toBeUndefined();
  });
});
