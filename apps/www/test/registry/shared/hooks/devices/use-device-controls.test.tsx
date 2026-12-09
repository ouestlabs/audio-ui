import { describe, expect, test } from "bun:test";
import { act, renderHook } from "@testing-library/react";
import { pageAgent } from "@/models/agent";
import { chorusDevice } from "@/registry/bases/shared/devices/chorus/device";
import { useDeviceControls } from "@/registry/bases/shared/hooks/devices/use-device-controls";

describe("useDeviceControls", () => {
  test("starts at the state given, the device's defaults where it names none", () => {
    const { result } = renderHook(() =>
      useDeviceControls(chorusDevice, { state: { depth: 70 } })
    );
    expect(result.current[0]).toStrictEqual({
      ...chorusDevice.defaults(),
      depth: 70,
    });
  });

  test("the panel's change moves the state, and a render reads the same state until the next change", () => {
    const { rerender, result } = renderHook(() =>
      useDeviceControls(chorusDevice)
    );
    const first = result.current[0];
    rerender();
    expect(result.current[0]).toBe(first);
    act(() => result.current[1]({ ...first, depth: 55 }));
    expect(result.current[0].depth).toBe(55);
    expect(result.current[2].parameter("depth").get()).toBe(55);
  });

  test("the page's agent sets a control by its id and the state follows, while the component is mounted", async () => {
    const { result, unmount } = renderHook(() =>
      useDeviceControls(chorusDevice)
    );
    const agent = pageAgent();
    let done: Awaited<ReturnType<typeof agent.act>> | undefined;
    await act(async () => {
      done = await agent.act({
        steps: [{ action: "set", args: [12], ref: "audioui.chorus.depth" }],
      });
    });
    expect(done?.ok).toBe(true);
    expect(result.current[0].depth).toBe(12);
    expect(
      agent.snapshot().some((entry) => entry.ref === "audioui.chorus")
    ).toBe(true);
    unmount();
    expect(
      agent
        .snapshot()
        .some((entry) => String(entry.ref).startsWith("audioui.chorus"))
    ).toBe(false);
  });
});
