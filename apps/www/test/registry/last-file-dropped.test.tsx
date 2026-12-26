import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { webAudio } from "@/registry/lib/web-audio";

// The blocks draw shadcn's icons through the registry, which a test has no bundler for.
mock.module("@/components/icon-placeholder", () => ({
  IconPlaceholder: () => null,
}));
// Imported once its modules are replaced.
const { default: BlockSampler } = await import(
  "@/registry/bases/components/device/react/block-sampler"
);
const { default: BlockStepSequencer } = await import(
  "@/registry/bases/components/sequencer/react/block-step-sequencer"
);

const samples = {
  getChannelData: () => new Float32Array(8),
  length: 8,
  numberOfChannels: 1,
};

/** A page whose files are read when the test says so, each told by its size. */
function page() {
  const reading = new Map<
    number,
    { read: (buffer: unknown) => void; refuse: (why: Error) => void }
  >();
  const decodeAudioData = ({ byteLength }: ArrayBuffer) =>
    new Promise((read, refuse) => {
      reading.set(byteLength, { read, refuse });
    });
  const own = { currentTime: 0, decodeAudioData, sampleRate: 48_000 };
  // Its nodes and their parameters take whatever they are told, and make no sound.
  const node: unknown = new Proxy(() => undefined, {
    apply: () => node,
    get: (_, key) => (key === "context" ? context : node),
    set: () => true,
  });
  const context: unknown = new Proxy(own, {
    get: (_, key) => Reflect.get(own, key) ?? node,
  });
  spies.push(
    spyOn(webAudio, "getContext").mockImplementation(
      () => context as AudioContext
    )
  );
  const settle = () =>
    act(() => new Promise<void>((resolve) => setTimeout(resolve, 5)));
  return {
    drop: async (on: Element, name: string, size: number) => {
      fireEvent.drop(on, {
        dataTransfer: {
          files: [new File([new Uint8Array(size)], name)],
          types: ["Files"],
        },
      });
      await settle();
    },
    read: async (size: number) => {
      reading.get(size)?.read(samples);
      await settle();
    },
    refuse: async (size: number) => {
      reading.get(size)?.refuse(new Error("no sound"));
      await settle();
    },
  };
}

const spies: { mockRestore: () => void }[] = [];

afterEach(() => {
  cleanup();
  for (const spy of spies.splice(0)) {
    spy.mockRestore();
  }
});

const BLOCKS = {
  "a row of the step sequencer": () => {
    const { container } = render(<BlockStepSequencer />);
    const [pad] = container.querySelectorAll("[data-row][data-computer-key]");
    return { on: pad as Element, shown: () => pad?.textContent };
  },
  "the sampler": () => {
    const { container } = render(<BlockSampler />);
    const group = container.firstElementChild as Element;
    return { on: group, shown: () => group.getAttribute("aria-label") };
  },
};

for (const [name, show] of Object.entries(BLOCKS)) {
  describe(`two files dropped quickly on ${name}`, () => {
    it("keeps the last dropped, read first", async () => {
      const { drop, read } = page();
      const { on, shown } = show();
      await drop(on, "long.wav", 2);
      await drop(on, "short.wav", 1);
      await read(1);
      expect(shown()).toContain("short");
      await read(2);
      expect(shown()).toContain("short");
    });

    it("keeps the last dropped, read last", async () => {
      const { drop, read } = page();
      const { on, shown } = show();
      await drop(on, "short.wav", 1);
      await drop(on, "long.wav", 2);
      await read(1);
      expect(shown()).toContain("short");
      await read(2);
      expect(shown()).toContain("long");
    });

    it("keeps the first where the last cannot be read", async () => {
      const { drop, read, refuse } = page();
      const { on, shown } = show();
      await drop(on, "long.wav", 2);
      await drop(on, "noise.txt", 1);
      await refuse(1);
      await read(2);
      expect(shown()).toContain("long");
    });
  });
}
