import { act } from "@testing-library/react";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The page's MIDI, the devices named `names` (one, Keys, by default), whose messages the test sends. */
export function fakeMidiDevice(...names: string[]) {
  const devices = (names.length > 0 ? names : ["Keys"]).map((name) => ({
    name,
    onmidimessage: null as ((event: { data: Uint8Array }) => void) | null,
  }));
  const access = {
    inputs: new Map(devices.map((device) => [device.name, device])),
    onstatechange: null,
  };
  Object.defineProperty(navigator, "requestMIDIAccess", {
    configurable: true,
    value: () => Promise.resolve(access),
  });
  const sendFrom = async (name: string, ...bytes: number[]) => {
    await act(async () => {
      access.inputs.get(name)?.onmidimessage?.({ data: new Uint8Array(bytes) });
      await wait(20);
    });
  };
  return {
    remove: () => {
      Reflect.deleteProperty(navigator, "requestMIDIAccess");
    },
    send: (...bytes: number[]) => sendFrom(devices[0]?.name ?? "", ...bytes),
    sendFrom,
  };
}
