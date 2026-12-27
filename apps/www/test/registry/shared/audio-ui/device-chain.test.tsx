import { afterEach, describe, expect, mock, test } from "bun:test";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { type ReactNode, useCallback, useState } from "react";
import type { DeviceWindowPlace } from "@/registry/bases/audio-ui/elements/device-chain";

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
const {
  DEVICE_DRAG_TYPE,
  DeviceChain,
  DeviceChainSlot,
  DeviceChainSlotControls,
} = await import("@/registry/bases/audio-ui/elements/device-chain");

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

/** A flat chain of one device, `room` px tall, whose panel asks for `tall` px, with the windows it is given. */
function windowed(room: number, tall: number) {
  const height = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "offsetHeight"
  );
  Object.defineProperties(HTMLElement.prototype, {
    clientHeight: { configurable: true, get: () => room },
    offsetHeight: { configurable: true, get: () => tall },
  });
  const change = mock();
  function Host() {
    const [windows, setWindows] = useState({});
    const keep = useCallback((id: string, place: DeviceWindowPlace | null) => {
      change(id, place);
      setWindows(place ? { [id]: place } : {});
    }, []);
    return (
      <DeviceChain
        flat
        onWindowChange={keep}
        order={["delay"]}
        windows={windows}
      >
        <DeviceChainSlot title="Delay" value="delay">
          <div data-slot="device-header">
            <DeviceChainSlotControls />
          </div>
        </DeviceChainSlot>
      </DeviceChain>
    );
  }
  const view = render(<Host />);
  return {
    change,
    restore: () => {
      Reflect.deleteProperty(HTMLElement.prototype, "clientHeight");
      Object.defineProperty(
        HTMLElement.prototype,
        "offsetHeight",
        height as PropertyDescriptor
      );
    },
    view,
  };
}

describe("windows", () => {
  test("a device goes in its own window, and back in the chain from its strip", () => {
    const { change, restore, view } = windowed(400, 365);
    fireEvent.click(
      view.getByRole("button", { name: "Open Delay in a window" })
    );
    expect(change).toHaveBeenCalledTimes(1);
    const own = view.getByRole("dialog", { name: "Delay" });
    expect(own.querySelector('[data-slot="device-header"]')).not.toBeNull();
    const strip = view.getByRole("group", { name: "Delay" });
    expect(strip.querySelector('[data-slot="device-header"]')).toBeNull();
    fireEvent.click(
      strip.querySelector('[data-part="device-chain-slot-fold"]') as HTMLElement
    );
    expect(change.mock.lastCall).toEqual(["delay", null]);
    expect(view.queryByRole("dialog")).toBeNull();
    view.getByRole("button", { name: "Fold Delay" });
    restore();
  });

  test("a device the chain is too short for is its strip, which opens it in its window", () => {
    const { change, restore, view } = windowed(140, 365);
    expect(change).not.toHaveBeenCalled();
    expect(view.queryByRole("button", { name: "Fold Delay" })).toBeNull();
    fireEvent.click(
      view.getByRole("button", { name: "Open Delay in a window" })
    );
    view.getByRole("dialog", { name: "Delay" });
    restore();
  });
});

describe("a device selected by its title bar", () => {
  /** A chain of a delay, and a rack that holds a reverb, with what each chain is asked to remove. */
  function chains() {
    const outer = mock();
    const inner = mock();
    const slot = (title: string, extra?: ReactNode) => (
      <DeviceChainSlot title={title} value={title.toLowerCase()}>
        <div data-slot="device-header">
          <span>{title} bar</span>
          <DeviceChainSlotControls />
        </div>
        <input aria-label={`${title} name`} />
        {extra}
      </DeviceChainSlot>
    );
    const view = render(
      <DeviceChain onRemove={outer} order={["delay", "rack"]}>
        {slot("Delay")}
        {slot(
          "Rack",
          <DeviceChain onRemove={inner} order={["reverb"]}>
            {slot("Reverb")}
          </DeviceChain>
        )}
      </DeviceChain>
    );
    return { inner, outer, view };
  }

  test("a click selects it and leaves it open; Delete and Backspace remove it", () => {
    const { outer, view } = chains();
    fireEvent.click(view.getByText("Delay bar"));
    const slot = view.getByRole("group", { name: "Delay" });
    expect(document.activeElement).toBe(slot);
    view.getByRole("button", { name: "Fold Delay" });
    fireEvent.keyDown(slot, { key: "Delete" });
    fireEvent.keyDown(slot, { key: "Backspace" });
    expect(outer.mock.calls).toEqual([["delay"], ["delay"]]);
  });

  test("a key held down, or pressed on a control inside, removes nothing", () => {
    const { outer, view } = chains();
    fireEvent.click(view.getByText("Delay bar"));
    fireEvent.keyDown(view.getByRole("group", { name: "Delay" }), {
      key: "Delete",
      repeat: true,
    });
    fireEvent.keyDown(view.getByRole("textbox", { name: "Delay name" }), {
      key: "Backspace",
    });
    expect(outer).not.toHaveBeenCalled();
  });

  test("a device of a rack goes, not the rack", () => {
    const { inner, outer, view } = chains();
    fireEvent.click(view.getByText("Reverb bar"));
    const slot = view.getByRole("group", { name: "Reverb" });
    expect(document.activeElement).toBe(slot);
    fireEvent.keyDown(slot, { key: "Delete" });
    expect(inner.mock.calls).toEqual([["reverb"]]);
    expect(outer).not.toHaveBeenCalled();
  });

  test("a double-click folds it", () => {
    const { view } = chains();
    fireEvent.doubleClick(view.getByText("Delay bar"));
    view.getByRole("button", { name: "Unfold Delay" });
  });
});
