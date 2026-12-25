import { afterEach, describe, expect, mock, test } from "bun:test";
import { cleanup, render, waitFor } from "@testing-library/react";
import { act } from "react";
import { createDeviceChains } from "@/models/chain";
import { createModelHistory } from "@/models/history";
import { createParameter } from "@/models/parameter";
import { createSequence } from "@/models/sequence";
import { createLevels } from "@/models/signal/levels";
import { createTracks } from "@/models/tracks";
import {
  describeDevice,
  libraryDevice,
} from "@/registry/lib/devices/device-library";
import { key, mockRect, pointer } from "../primitives/helpers.ts";

// The panels draw shadcn's icons through the registry, which a test has no bundler for.
mock.module("@/components/icon-placeholder", () => ({
  IconPlaceholder: () => null,
}));
mock.module("@/lib/utils", () => ({
  cn: (...classes: unknown[]) => classes.filter(Boolean).join(" "),
}));

// Imported once its modules are replaced.
const { TrackChain } = await import(
  "@/registry/bases/audio-ui/panels/track-chain"
);
const { Mixer } = await import("@/registry/bases/audio-ui/panels/mixer");

const PARAMETERS = [
  {
    default: 0,
    id: "volume",
    label: "Volume",
    max: 6,
    min: -70,
    step: 0.1,
    unit: "dB",
  },
  { default: 0, id: "pan", label: "Pan", max: 50, min: -50, step: 1 },
] as const;

const COMPRESSOR = "audioui.compressor";

/** Two tracks, a compressor on the first, and the undo of what is done to them. */
function song() {
  const sequence = createSequence({
    id: "song",
    kind: "clips",
    label: "Song",
    lanes: [
      { id: "drums", label: "Drums" },
      { id: "bass", label: "Bass" },
    ],
    length: 16,
    step: 1,
  });
  const history = createModelHistory();
  const tracks = createTracks({
    batch: history.batch,
    initial: [
      {
        devices: [
          {
            device: COMPRESSOR,
            id: "comp",
            state: libraryDevice(COMPRESSOR)?.device.defaults() ?? {},
          },
        ],
        id: "drums",
      },
      { id: "bass" },
    ],
    parameters: PARAMETERS,
    sequence,
  });
  history.track(tracks);
  const chains = createDeviceChains({ describe: describeDevice, tracks });
  const steps: string[] = [];
  tracks.subscribe((change) => {
    if (change.type === "commit") {
      steps.push(change.reason);
    }
  });
  return { chains, history, steps, tracks };
}

const levelsOf = (track: string | null) =>
  createLevels({ id: `${track}`, label: "Out" });

/** The next frame and the task after it: a drag moves by the frame, and what is let go is over a task later. */
const settled = () =>
  act(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => setTimeout(resolve, 2));
      })
  );

/** A knob or a fader as a person turns it, by a pointer or by the keys. */
function hand(within: HTMLElement, name: string) {
  const input = within.querySelector(
    `input[aria-label="${name}"]`
  ) as HTMLInputElement;
  const control = input.closest(
    '[data-slot="knob-control"], [data-slot="fader-control"]'
  ) as HTMLElement;
  mockRect(control, { bottom: 100, height: 100, right: 100, width: 100 });
  // Over the top of the control, so a way across turns a knob round its middle.
  const send = (type: "pointerdown" | "pointermove" | "pointerup", x: number) =>
    act(() => pointer(control, type, { clientX: x, clientY: 0, pointerId: 1 }));
  return {
    escape: () => act(() => key(document.body, "Escape")),
    press: (pressed: string, repeat = false) =>
      act(() => key(input, pressed, { repeat })),
    release: () => send("pointerup", 50),
    releaseKey: () =>
      act(() =>
        input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true }))
      ),
    /** Pressed at its top, and held. */
    hold: () => send("pointerdown", 50),
    /** Taken across to a place while it is held, and drawn there. */
    to: (place: number) => {
      send("pointermove", place);
      return settled();
    },
    value: () => Number(input.value),
  };
}

afterEach(cleanup);

describe("a device's knob in a track's chain", () => {
  const drawn = async () => {
    const made = song();
    const { container, unmount } = render(
      <TrackChain chains={made.chains} track="drums" />
    );
    // Its panel loads the first time it is drawn.
    await waitFor(() => hand(container, "Threshold"));
    return { ...made, knob: hand(container, "Threshold"), unmount };
  };

  test("turned once is one step of undo", async () => {
    const { history, knob, steps } = await drawn();
    knob.hold();
    await knob.to(60);
    await knob.to(70);
    await knob.to(80);
    const turned = knob.value();
    expect(turned).not.toBe(-18);
    expect(steps).toEqual([]);
    knob.release();
    await settled();
    expect(steps).toHaveLength(1);
    expect(knob.value()).toBe(turned);
    act(() => history.undo());
    expect(knob.value()).toBe(-18);
    expect(history.canUndo()).toBe(false);
  });

  test("given up by Escape is back as it was, with no step, and the next is one", async () => {
    const { knob, steps, tracks } = await drawn();
    knob.hold();
    await knob.to(60);
    await knob.to(70);
    knob.escape();
    await settled();
    knob.release();
    await settled();
    expect(knob.value()).toBe(-18);
    expect(steps).toEqual([]);
    act(() => tracks.mute("bass"));
    expect(steps).toHaveLength(1);
  });

  test("turned and brought back is no step", async () => {
    const { knob, steps, tracks } = await drawn();
    knob.hold();
    await knob.to(70);
    await knob.to(50);
    knob.release();
    await settled();
    expect(knob.value()).toBe(-18);
    expect(steps).toEqual([]);
    act(() => tracks.mute("bass"));
    expect(steps).toHaveLength(1);
  });

  test("moved by a key held is one step, and each press its own", async () => {
    const { knob, steps } = await drawn();
    knob.press("ArrowUp");
    knob.press("ArrowUp", true);
    knob.press("ArrowUp", true);
    knob.releaseKey();
    await settled();
    expect(steps).toHaveLength(1);
    knob.press("ArrowUp");
    knob.releaseKey();
    await settled();
    expect(steps).toHaveLength(2);
    expect(knob.value()).toBe(-16);
  });

  test("whose chain goes in the middle of a turn is back as it was", async () => {
    const { chains, knob, steps, tracks, unmount } = await drawn();
    knob.hold();
    await knob.to(60);
    await knob.to(70);
    unmount();
    await settled();
    expect(chains.devices("drums")[0]?.state.thresholdDb).toBe(-18);
    expect(steps).toEqual([]);
    act(() => tracks.mute("bass"));
    expect(steps).toHaveLength(1);
  });
});

describe("a channel's pan in the mixer", () => {
  const drawn = () => {
    const made = song();
    const { container, unmount } = render(
      <Mixer
        levelsOf={levelsOf}
        main={createParameter({ ...PARAMETERS[0], id: "main" })}
        tracks={made.tracks}
      />
    );
    return { ...made, pan: hand(container, "Pan"), unmount };
  };
  /** Mutes a track, which is a step of its own once nothing is held. */
  const muted = ({ steps, tracks }: ReturnType<typeof song>) => {
    act(() => tracks.mute("bass"));
    return steps.length;
  };

  test("turned once is one step", async () => {
    const mixer = drawn();
    mixer.pan.hold();
    await mixer.pan.to(60);
    await mixer.pan.to(70);
    await mixer.pan.to(80);
    mixer.pan.release();
    await settled();
    expect(mixer.pan.value()).not.toBe(0);
    expect(mixer.steps).toHaveLength(1);
    expect(muted(mixer)).toBe(2);
  });

  test("given up by Escape leaves what follows its own step", async () => {
    const mixer = drawn();
    mixer.pan.hold();
    await mixer.pan.to(60);
    await mixer.pan.to(70);
    mixer.pan.escape();
    await settled();
    mixer.pan.release();
    expect(mixer.pan.value()).toBe(0);
    expect(mixer.steps).toEqual([]);
    expect(muted(mixer)).toBe(1);
  });

  test("turned by a few pixels is one step too", async () => {
    const mixer = drawn();
    mixer.pan.hold();
    await mixer.pan.to(56);
    mixer.pan.release();
    await settled();
    expect(mixer.pan.value()).not.toBe(0);
    expect(mixer.steps).toHaveLength(1);
    expect(muted(mixer)).toBe(2);
  });

  test("turned and brought back leaves what follows its own step", async () => {
    const mixer = drawn();
    act(() => mixer.tracks.setValue("drums", "pan", 0));
    mixer.pan.hold();
    await mixer.pan.to(70);
    await mixer.pan.to(50);
    mixer.pan.release();
    await settled();
    expect(mixer.pan.value()).toBe(0);
    expect(mixer.steps).toHaveLength(1);
    expect(muted(mixer)).toBe(2);
  });

  test("gone in the middle of a turn leaves what follows its own step", async () => {
    const mixer = drawn();
    mixer.pan.hold();
    await mixer.pan.to(60);
    await mixer.pan.to(70);
    mixer.unmount();
    await settled();
    const before = mixer.steps.length;
    expect(muted(mixer)).toBe(before + 1);
  });
});
