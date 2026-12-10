import { afterEach, describe, expect, mock, test } from "bun:test";
import { act, cleanup, fireEvent, render } from "@testing-library/react";

mock.module("@/components/icon-placeholder", () => ({
  IconPlaceholder: () => null,
}));
// The site's own ui components, which the chain's menu is made of, ask the router where they are.
mock.module("@tanstack/react-router", () => ({
  useLocation: ({
    select,
  }: {
    select: (l: { pathname: string; search: object }) => string;
  }) => select({ pathname: "/", search: {} }),
  useNavigate: () => () => undefined,
}));
const { DEVICE_DRAG_TYPE, DeviceChain, DeviceChainSlot } = await import(
  "@/registry/bases/shared/audio-ui/elements/device-chain"
);

// happy-dom lays nothing out: each test says what is under the pointer.
document.elementsFromPoint = () => [];

afterEach(cleanup);

/** A chain that holds a rack, 700 px wide: its face, then its chain from 250 px with one device. */
function rack() {
  const outer = { add: mock(), receive: mock() };
  const inner = { add: mock(), receive: mock() };
  const view = render(
    <DeviceChain
      onAdd={outer.add}
      onMove={mock()}
      onReceive={outer.receive}
      order={["rack"]}
    >
      <DeviceChainSlot title="Rack" value="rack">
        <p>Macros</p>
        <DeviceChain
          onAdd={inner.add}
          onMove={mock()}
          onReceive={inner.receive}
          order={["delay"]}
        >
          <DeviceChainSlot title="Delay" value="delay">
            <div data-slot="device-header">Delay</div>
          </DeviceChainSlot>
        </DeviceChain>
      </DeviceChainSlot>
    </DeviceChain>
  );
  view.getByRole("group", { name: "Rack" }).getBoundingClientRect = () =>
    new DOMRect(0, 0, 700, 300);
  view.getByRole("group", { name: "Delay" }).getBoundingClientRect = () =>
    new DOMRect(250, 0, 300, 300);
  return { face: view.getByText("Macros"), inner, outer, view };
}

/** Drags the rack's device by its title bar and lets it go over the rack's face, at `x`. */
async function carry(x: number) {
  const chains = rack();
  document.elementFromPoint = () => chains.face;
  const at = (type: string, clientX: number) =>
    new PointerEvent(type, {
      bubbles: true,
      button: 0,
      buttons: type === "pointerup" ? 0 : 1,
      clientX,
      clientY: 20,
      isPrimary: true,
      pointerId: 1,
      pointerType: "mouse",
    });
  const send = async (target: EventTarget, event: Event) => {
    await act(async () => {
      target.dispatchEvent(event);
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
  };
  await send(
    chains.view.getByText("Delay", { selector: "[data-slot]" }),
    at("pointerdown", 400)
  );
  await send(document, at("pointermove", x));
  await send(document, at("pointerup", x));
  return chains;
}

/** Drops a device of the library on the rack's face, at `x`. */
function dropFromLibrary(x: number) {
  const chains = rack();
  for (const type of ["dragover", "drop"]) {
    const event = new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      clientX: x,
    });
    Object.defineProperty(event, "dataTransfer", {
      value: {
        getData: () => "audioui.chorus",
        types: [DEVICE_DRAG_TYPE],
      },
    });
    fireEvent(chains.face, event);
  }
  return chains;
}

describe("a rack in a device chain", () => {
  test("its first pixels are the chain around it: a device of the rack goes before it", async () => {
    const { inner, outer } = await carry(10);
    expect(outer.receive.mock.calls).toEqual([["delay", 0]]);
    expect(inner.receive).not.toHaveBeenCalled();
  });

  test("anywhere else on it, a device of the rack stays in it", async () => {
    const { outer } = await carry(100);
    expect(outer.receive).not.toHaveBeenCalled();
  });

  test("a device of the library dropped on its first pixels goes before it", () => {
    const { inner, outer } = dropFromLibrary(10);
    expect(outer.add.mock.calls).toEqual([["audioui.chorus", 0]]);
    expect(inner.add).not.toHaveBeenCalled();
  });

  test("a device of the library dropped further on goes into it", () => {
    const { inner, outer } = dropFromLibrary(100);
    expect(inner.add).toHaveBeenCalledTimes(1);
    expect(outer.add).not.toHaveBeenCalled();
  });
});
