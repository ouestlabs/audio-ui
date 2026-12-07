import { describe, expect, it } from "bun:test";
import {
  type PolySynthState,
  polySynthDevice,
} from "@/components/audio-ui/devices/poly-synth/device";
import { createDeviceControls } from "@/models/device";

const controls = () => createDeviceControls(polySynthDevice);

describe("a device's controls", () => {
  it("makes a control of each parameter, gathered by the device's groups, each with an id of its own", () => {
    const made = controls();
    expect(made.parameters).toHaveLength(polySynthDevice.parameters.length);
    expect(
      made.groups.map((group) => [
        group.label,
        group.parameters.map((parameter) => parameter.label),
      ])
    ).toStrictEqual([
      ["Oscillators", ["Saw", "Pulse", "Pulse width", "Sub", "Noise"]],
      ["Filter", ["Cutoff", "Resonance", "Envelope amount", "Key follow"]],
      ["Envelope", ["Attack", "Decay", "Sustain", "Release"]],
      ["Vibrato", ["Vibrato rate", "Vibrato depth"]],
      ["Output", ["Volume"]],
    ]);
    expect(made.parameter("keys").id).toBe("audioui.poly-synth.keys");
    expect(() => made.parameter("drive")).toThrow(
      "Poly Synth has no parameter drive."
    );
  });

  it("gives two of the same device ids of their own, and their panels names", () => {
    const one = createDeviceControls(polySynthDevice, {
      id: "lead",
      label: "Lead",
    });
    const other = createDeviceControls(polySynthDevice, { id: "pad" });
    expect(one.parameter("cutoff").id).toBe("lead.cutoff");
    expect(other.parameter("cutoff").id).toBe("pad.cutoff");
    expect([one.panel.id, one.panel.label]).toStrictEqual(["lead", "Lead"]);
    expect([other.panel.id, other.panel.label]).toStrictEqual([
      "pad",
      "Poly Synth",
    ]);
  });

  it("makes the state for the engine as a control moves, a gesture's changes each, its commit not again", () => {
    const made = controls();
    const states: PolySynthState[] = [];
    made.subscribe((state) => states.push(state));
    made.parameter("cutoff").set("4 kHz");
    const attack = made.parameter("attack");
    attack.begin({ reason: "drag", source: "mouse" });
    attack.set(2);
    attack.set(3);
    attack.end();
    expect(states.map((state) => [state.cutoff, state.attack])).toStrictEqual([
      [8.1, 1],
      [8.1, 2],
      [8.1, 3],
    ]);
    expect(made.state()).toStrictEqual({
      ...polySynthDevice.defaults(),
      attack: 3,
      cutoff: 8.1,
    });
  });

  it("starts at a state, loads a whole one, the defaults where it names none, and says whether the controls make one", () => {
    const made = createDeviceControls(polySynthDevice, {
      state: { attack: 3, chorus: "II" },
    });
    expect(made.state()).toStrictEqual({
      ...polySynthDevice.defaults(),
      attack: 3,
      chorus: "II",
    });
    expect(made.matches({ attack: 3, chorus: "II" })).toBe(true);
    expect(made.matches({ attack: 3 })).toBe(false);
    expect(made.load({ cutoff: 2 }, { source: "agent" })).toStrictEqual({
      ok: true,
    });
    expect(made.state()).toStrictEqual({
      ...polySynthDevice.defaults(),
      cutoff: 2,
    });
    expect(made.matches({ cutoff: 2 })).toBe(true);
    made.parameter("cutoff").guard((_, details) => details.cancel());
    expect(made.load({ cutoff: 4 })).toMatchObject({ ok: false });
  });

  it("reads the panel group by group, what each control shows, the controls in no group last", () => {
    const made = controls();
    made.parameter("attack").set("250 ms");
    const read = made.panel.agent.read();
    expect(read.groups).toMatchObject({
      Envelope: { Attack: "248 ms", Sustain: "70%" },
      Filter: { Cutoff: "1.2 kHz", Resonance: "2.8 dB" },
      Output: { Volume: "-14.1 dB" },
    });
    expect(read.others).toStrictEqual({ Chorus: "I" });
    expect(made.panel.agent.actions).toStrictEqual([]);
  });
});
