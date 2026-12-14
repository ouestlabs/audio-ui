import { describe, expect, it } from "bun:test";
import type { ParameterDescriptor } from "@/engine/device";
import { createAutomation } from "../automation";
import { createModelHistory } from "../history";
import { createMeter } from "../meter";
import { createSelection } from "../selection";
import { createSequence } from "../sequence";
import { createTracks, lanesFor, type Track } from "../tracks";
import { deviceParameterId, deviceParameters, withValues } from "./parameters";
import { newRack, RACK_DEVICE, type TrackDevice } from "./rack";

const DELAY: readonly ParameterDescriptor[] = [
  { default: 20, id: "mix", label: "Mix", max: 100, min: 0, unit: "%" },
  { default: false, id: "sync", kind: "toggle", label: "Sync" },
  {
    default: "tape",
    id: "mode",
    kind: "choice",
    label: "Mode",
    options: [
      { label: "Tape", value: "tape" },
      { label: "Digital", value: "digital" },
    ],
  },
];
const describeDevice = (device: string) =>
  device === "delay" ? { name: "Delay", parameters: DELAY } : undefined;

const delay = (id: string, mix = 50): TrackDevice => ({
  device: "delay",
  id,
  state: { mix, mode: "tape", sync: false },
});
const rack = (inside: TrackDevice): TrackDevice => {
  const made = newRack("chain", [inside]);
  return {
    device: RACK_DEVICE,
    id: "rack-1",
    rack: {
      ...made,
      macros: made.macros.map((macro, index) =>
        index === 0 ? { ...macro, name: "Space", value: 0.25 } : macro
      ),
    },
    state: {},
  };
};

/** Two tracks, the keys through a delay, with their automation and its steps. */
function song(devices: readonly TrackDevice[] = [delay("delay-1")]) {
  const meter = createMeter({ length: 32 });
  const initial: Track[] = [
    { devices, id: "keys", name: "Keys" },
    { id: "bass", name: "Bass" },
  ];
  const sequence = createSequence(
    {
      id: "song",
      kind: "clips",
      label: "Song",
      lanes: lanesFor(initial),
      length: 32,
      step: 1,
    },
    { places: meter }
  );
  const points = createSequence(
    {
      id: "automation",
      kind: "points",
      label: "Automation",
      length: 32,
      step: 1,
    },
    { places: meter }
  );
  const history = createModelHistory();
  const selection = createSelection({ places: meter, points, sequence });
  const tracks = createTracks({
    automation: points,
    batch: history.batch,
    describe: describeDevice,
    initial,
    parameters: [
      {
        default: 0,
        id: "volume",
        label: "Volume",
        max: 6,
        min: -70,
        unit: "dB",
      },
    ],
    selection,
    sequence,
  });
  history.track(tracks);
  history.track(points);
  const automation = createAutomation({
    batch: history.batch,
    places: meter,
    selection,
    sequence: points,
    tracks,
  });
  return { automation, history, points, tracks };
}

const MIX = deviceParameterId("delay-1", "mix");

describe("a device's parameters (AUT-001)", () => {
  it("are its track's, after the track's own, under the device's name", () => {
    const { tracks } = song([delay("delay-1"), delay("delay-2")]);
    const keys = tracks.trackOf("keys") as Track;
    expect(tracks.parameters(keys).map((each) => each.label)).toEqual([
      "Volume",
      "Delay Mix",
      "Delay Sync",
      "Delay Mode",
      "Delay 2 Mix",
      "Delay 2 Sync",
      "Delay 2 Mode",
    ]);
    expect(tracks.parameterGroups(keys).map((group) => group.name)).toEqual([
      "Delay",
      "Delay 2",
    ]);
  });

  it("stand where the device has them until a line moves them", () => {
    const { automation, tracks } = song();
    expect(automation.valueAt(`keys/${MIX}`, 4)).toBe(50);
    expect(tracks.value("keys", MIX)).toBe(50);
    expect(tracks.setValue("keys", "Delay Mix", 80)).toMatchObject({
      ok: true,
    });
    expect(tracks.trackOf("keys")?.devices?.[0]?.state.mix).toBe(80);
    expect(automation.valueAt(`keys/${MIX}`, 4)).toBe(80);
    expect(tracks.setValue("keys", "Delay Mode", "digital").ok).toBe(true);
    expect(tracks.trackOf("keys")?.devices?.[0]?.state.mode).toBe("digital");
  });

  it("are named by an agent as any other, and take a line", () => {
    const { automation, points } = song();
    expect(automation.add("Delay Mix", "keys").ok).toBe(true);
    expect(automation.lanes("keys").map((lane) => lane.id)).toEqual([
      `keys/${MIX}`,
    ]);
    expect(
      automation.laneOf({ parameter: "Delay Mix", track: "Keys" })?.id
    ).toBe(`keys/${MIX}`);
    points.edit([
      {
        item: { lane: `keys/${MIX}`, length: 0, start: 0, value: 0 },
        type: "add",
      },
      {
        item: { lane: `keys/${MIX}`, length: 0, start: 8, value: 100 },
        type: "add",
      },
    ]);
    expect(automation.valueAt(`keys/${MIX}`, 4)).toBe(50);
    expect(automation.valueAt(`keys/${MIX}`, 6)).toBe(75);
  });

  it("go with their device, their line and their lane too, and come back with it (AUT-004)", () => {
    const { automation, history, points, tracks } = song();
    automation.add("Delay Mix", "keys");
    points.edit([
      {
        item: { lane: `keys/${MIX}`, length: 0, start: 0, value: 10 },
        type: "add",
      },
    ]);
    tracks.setDevices("keys", []);
    expect(points.get()).toEqual([]);
    expect(tracks.trackOf("keys")?.automation).toEqual([]);
    history.undo();
    expect(points.get()).toHaveLength(1);
    expect(automation.lanes("keys")).toHaveLength(1);
  });

  it("are copied with their track, each on the copy's own device (AUT-004)", () => {
    const { points, tracks } = song();
    points.edit([
      {
        item: { lane: `keys/${MIX}`, length: 0, start: 0, value: 10 },
        type: "add",
      },
    ]);
    tracks.duplicate("keys");
    const copy = tracks.trackOf("Keys 2")?.id;
    expect(points.get().map((point) => point.lane)).toEqual([
      `keys/${MIX}`,
      `${copy}/${MIX}`,
    ]);
  });
});

describe("a device's knob turned by hand (AUT-003)", () => {
  const turned = (mix: number): TrackDevice[] => [delay("delay-1", mix)];
  const line = {
    item: { lane: `keys/${MIX}`, length: 0, start: 0, value: 10 },
    type: "add" as const,
  };

  it("plays in place of its line until it is re-enabled", () => {
    const { automation, points, tracks } = song();
    const stop = automation.follow();
    points.edit([line]);
    tracks.setDevices("keys", turned(70), { source: "mouse" });
    expect(automation.held(`keys/${MIX}`)).toBe(70);
    expect(automation.overridden(`keys/${MIX}`)).toBe(true);
    automation.reenable(`keys/${MIX}`);
    expect(automation.held(`keys/${MIX}`)).toBeUndefined();
    stop();
  });

  it("goes back with an undo, still by hand", () => {
    const { automation, history, points, tracks } = song();
    const stop = automation.follow();
    points.edit([line]);
    tracks.setDevices("keys", turned(70), { source: "mouse" });
    tracks.setDevices("keys", turned(90), { source: "mouse" });
    history.undo();
    expect(automation.held(`keys/${MIX}`)).toBe(70);
    stop();
  });

  it("is only its own with no line", () => {
    const { automation, tracks } = song();
    const stop = automation.follow();
    tracks.setDevices("keys", turned(70), { source: "mouse" });
    expect(automation.held(`keys/${MIX}`)).toBeUndefined();
    stop();
  });
});

describe("a rack (AUT-002)", () => {
  it("has its macros for parameters, in percent, then those of what it holds", () => {
    const [own] = deviceParameters([rack(delay("delay-1"))], describeDevice);
    const [inside] = own?.within ?? [];
    expect(own?.parameters).toHaveLength(8);
    expect(own?.parameters[0]).toMatchObject({
      default: 25,
      label: "Rack Space",
      unit: "%",
    });
    expect(inside).toMatchObject({
      device: "delay-1",
      name: "Chain 1 Delay",
    });
  });

  it("plays with the values given in place of its own, itself left as it is", () => {
    const held = rack(delay("delay-1"));
    const played = withValues(
      held,
      new Map<string, number | boolean>([
        [deviceParameterId("rack-1", "macro-1"), 50],
        [MIX, 10],
        [deviceParameterId("delay-1", "sync"), true],
      ])
    );
    expect(played.rack?.macros[0]?.value).toBe(0.5);
    expect(played.rack?.chains[0]?.devices[0]?.state).toEqual({
      mix: 10,
      mode: "tape",
      sync: true,
    });
    expect(held.rack?.macros[0]?.value).toBe(0.25);
    expect(withValues(held, new Map([[MIX, 50]]))).toBe(held);
    expect(withValues(held, new Map([["volume", 0]]))).toBe(held);
  });
});
