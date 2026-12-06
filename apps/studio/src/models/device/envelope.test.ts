import { describe, expect, it } from "bun:test";
import {
  attackSeconds,
  decaySeconds,
  polySynthDevice,
  releaseSeconds,
} from "@/components/audio-ui/devices/poly-synth/device";
import { createDeviceControls } from "@/models/device";
import { createDeviceEnvelope } from "@/models/device/envelope";
import { createModelHistory } from "@/models/history";

/** The poly synth's envelope, its stages on the curves its engine plays, and a history tracking its controls. */
function synth() {
  const controls = createDeviceControls(polySynthDevice);
  const history = createModelHistory();
  for (const parameter of controls.parameters) {
    history.track(parameter);
  }
  const envelope = createDeviceEnvelope({
    attack: {
      constants: 4,
      parameter: controls.parameter("attack"),
      seconds: attackSeconds,
    },
    decay: {
      constants: 3,
      parameter: controls.parameter("decay"),
      seconds: decaySeconds,
    },
    release: {
      constants: 4,
      parameter: controls.parameter("release"),
      seconds: releaseSeconds,
    },
    sustain: controls.parameter("sustain"),
  });
  const values = () =>
    ["attack", "decay", "sustain", "release"].map((id) =>
      controls.parameter(id).get()
    );
  return { controls, envelope, history, values };
}

const USER = { reason: "drag", source: "user" } as const;

describe("a device's envelope", () => {
  it("draws its defaults: the ends fixed, each time as wide as it lasts on one log scale, on the curves the engine plays", () => {
    const [start, peak, held, released, end] = synth().envelope.points();
    expect(start).toMatchObject({ fixed: true, x: 0, y: 0 });
    expect(start?.curve).toBeCloseTo(-4 / 11, 6);
    expect(peak?.x).toBeCloseTo(0.025_87, 4);
    expect(peak?.y).toBe(1);
    expect(peak?.curve).toBeCloseTo(-3 / 11, 6);
    expect(held?.x).toBeCloseTo(0.1899, 4);
    expect(held?.y).toBeCloseTo(0.7, 6);
    expect(held?.curve).toBeUndefined();
    expect(released?.x).toBeCloseTo(0.8759, 4);
    expect(released?.y).toBeCloseTo(0.7, 6);
    expect(released?.curve).toBeCloseTo(-4 / 11, 6);
    expect(end).toEqual({ fixed: true, x: 1, y: 0 });
  });

  it("shows a 3 ms attack and a 5 s release on the same scale, the longest a whole stage", () => {
    const { controls, envelope } = synth();
    controls.parameter("attack").set(0);
    controls.parameter("release").set(10);
    const [, peak, , released] = envelope.points();
    expect(peak?.x).toBe(0);
    expect(released?.x).toBeCloseTo(0.7, 6);
  });

  it("moves the attack's peak by its time on its step, the decay and the release keeping theirs, one step of undo", () => {
    const { envelope, history, values } = synth();
    const before = envelope.points();
    const next = envelope.move(before, 1, { x: 0.1, y: 0.2 });
    expect(next?.[1]?.y).toBe(1);
    expect(next?.[1]?.x).toBeCloseTo(0.1009, 4);
    expect((next?.[2]?.x ?? 0) - (next?.[1]?.x ?? 0)).toBeCloseTo(
      (before[2]?.x ?? 0) - (before[1]?.x ?? 0),
      9
    );
    expect(next?.[3]).toEqual(before[3]);
    expect(envelope.change(next ?? [], { index: 1, ...USER })).toBe(true);
    envelope.end(history);
    expect(values()).toEqual([3.9, 5, 7, 3]);
    expect(envelope.points()).toEqual(next ?? []);
    history.undo();
    expect(values()).toEqual([1, 5, 7, 3]);
  });

  it("moves the decay's end by the decay and the sustain, one gesture of both and one step of undo", () => {
    const { envelope, history, values } = synth();
    const before = envelope.points();
    const next = envelope.move(before, 2, {
      x: (before[1]?.x ?? 0) + 0.15,
      y: 0.4,
    });
    expect(next?.[3]?.y).toBeCloseTo(0.4, 6);
    envelope.change(next ?? [], { index: 2, ...USER });
    envelope.end(history);
    expect(values()).toEqual([1, 4.4, 4, 3]);
    history.undo();
    expect(values()).toEqual([1, 5, 7, 3]);
  });

  it("moves the release's start by the release and the sustain", () => {
    const { envelope, history, values } = synth();
    const next = envelope.move(envelope.points(), 3, { x: 0.8, y: 0.9 });
    envelope.change(next ?? [], { index: 3, ...USER });
    envelope.end(history);
    expect(values()).toEqual([1, 5, 9, 6]);
  });

  it("keeps a time in its range, however far its point goes", () => {
    const { envelope } = synth();
    const far = envelope.move(envelope.points(), 1, { x: 0.9, y: 1 });
    expect(far?.[1]?.x).toBeCloseTo(0.2587, 4);
    const near = envelope.move(envelope.points(), 3, { x: 0.99, y: 0.7 });
    envelope.change(near ?? [], { index: 3, ...USER });
    expect(envelope.parameters[3]?.get()).toBe(0);
  });

  it("moves no fixed point, refuses a bend, and what a guard refuses stays", () => {
    const { controls, envelope, values } = synth();
    const points = envelope.points();
    expect(envelope.move(points, 0, { x: 0.2, y: 0.5 })).toBeNull();
    expect(envelope.move(points, 4, { x: 0.8, y: 0.5 })).toBeNull();
    expect(envelope.change(points, { index: 1, reason: "curve" })).toBe(false);
    const stop = controls
      .parameter("sustain")
      .guard((_, details) => details.cancel());
    const next = envelope.move(points, 2, { x: 0.3, y: 0.2 });
    expect(envelope.change(next ?? [], { index: 2, ...USER })).toBe(false);
    expect(values()).toEqual([1, 5, 7, 3]);
    stop();
  });

  it("gives the same points while the parameters stay, and new ones once one moves", () => {
    const { controls, envelope } = synth();
    const first = envelope.points();
    expect(envelope.points()).toBe(first);
    controls.parameter("decay").set(8);
    expect(envelope.points()).not.toBe(first);
  });

  it("names each handle and reads its values", () => {
    const { envelope } = synth();
    expect([1, 2, 3].map(envelope.label)).toEqual([
      "Attack point",
      "Decay and sustain point",
      "Release and sustain point",
    ]);
    expect([1, 2, 3].map(envelope.describe)).toEqual([
      "Attack 6 ms",
      "Decay 173 ms, sustain 70%",
      "Release 65 ms, sustain 70%",
    ]);
  });
});
