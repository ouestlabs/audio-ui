import { describe, expect, it } from "bun:test";
import { createModelHistory } from "../history";
import { createSequence } from "../sequence";
import { createTracks } from "../tracks";
import {
  type ChainDeviceDescription,
  createDeviceChains,
  dropDevice,
  findDevice,
  movePad,
  placeDevice,
  setPad,
  zoned,
} from ".";
import {
  DRUM_RACK_DEVICE,
  newRack,
  RACK_DEVICE,
  type TrackDevice,
} from "./rack";

const AGENT = { reason: "agent", source: "agent" };

/** Two devices of a library: a compressor, its threshold from -60 to 0, and a synth, an instrument. */
const LIBRARY: Record<string, ChainDeviceDescription> = {
  "audioui.compressor": {
    defaults: () => ({ threshold: -18 }),
    instrument: false,
    name: "Compressor",
    sanitize: (state) => ({
      threshold: Math.min(0, Math.max(-60, Number(state.threshold ?? -18))),
    }),
  },
  "audioui.poly-synth": {
    defaults: () => ({ cutoff: 2000 }),
    instrument: true,
    name: "Poly Synth",
    sanitize: (state) => ({ cutoff: Number(state.cutoff ?? 2000) }),
  },
};

/** A drum track and a keys track, MIDI, and their chains, every change one step of the history. */
function setup() {
  const sequence = createSequence(
    {
      id: "song",
      kind: "clips",
      label: "Song",
      lanes: [
        { id: "drums", label: "Drums" },
        { id: "keys", label: "Keys" },
      ],
      length: 32,
      step: 1,
    },
    { items: [] }
  );
  const history = createModelHistory();
  const tracks = createTracks({
    batch: history.batch,
    initial: [{ id: "keys", kind: "midi" }],
    sequence,
  });
  history.track(tracks);
  const chains = createDeviceChains({
    describe: (id) => LIBRARY[id],
    tracks,
  });
  return { chains, history, tracks };
}

const ids = (devices: readonly TrackDevice[]) => devices.map((each) => each.id);

describe("a chain as data", () => {
  const a: TrackDevice = { device: "fx", id: "a", state: {} };
  const b: TrackDevice = { device: "fx", id: "b", state: {} };
  const synth: TrackDevice = {
    device: "synth",
    id: "s",
    instrument: true,
    state: {},
  };
  const rack: TrackDevice = {
    device: RACK_DEVICE,
    id: "r",
    rack: newRack("c", [b]),
    state: {},
  };

  it("places an instrument first, in place of the one there was, and an effect after it", () => {
    expect(ids(placeDevice([a], synth))).toEqual(["s", "a"]);
    expect(ids(placeDevice([synth, a], b, 0))).toEqual(["s", "b", "a"]);
    const other = { ...synth, id: "t" };
    expect(ids(placeDevice([synth, a], other))).toEqual(["t", "a"]);
  });

  it("finds and drops a device down the racks, the same chain when it is not there", () => {
    expect(findDevice([a, rack], "b")).toBe(b);
    const chain = [a, rack];
    expect(dropDevice(chain, "nowhere")).toBe(chain);
    const dropped = dropDevice(chain, "b");
    expect(dropped[1]?.rack?.chains[0]?.devices).toEqual([]);
  });

  it("puts a pad's sound on, moves a pad and keeps a zone in range", () => {
    const kit = setPad(
      newRack("c"),
      36,
      {
        decay: 0.2,
        kind: "synth",
        tune: 0,
        voice: "kick",
      },
      "kick"
    );
    const pad = kit.chains.find((chain) => chain.id === "kick");
    expect(pad?.pad?.note).toBe(36);
    const moved = movePad(kit, "kick", 38);
    expect(moved.chains.find((chain) => chain.id === "kick")?.pad?.note).toBe(
      38
    );
    expect(zoned(undefined, { keys: [200, -4], velocity: [0.5, 2] })).toEqual({
      keys: [0, 127],
      velocity: [0.5, 1],
    });
  });
});

describe("the device chains of the tracks", () => {
  it("add a device at rest, an instrument only on a MIDI track and first there", () => {
    const { chains } = setup();
    expect(
      chains.add("Drums", "audioui.compressor", undefined, AGENT)
    ).toMatchObject({
      device: "Compressor",
      id: "compressor-1",
      ok: true,
    });
    expect(chains.devices("drums")[0]?.state).toEqual({ threshold: -18 });
    expect(chains.add("Drums", "audioui.poly-synth").ok).toBe(false);
    chains.add("Keys", "audioui.compressor");
    chains.add("Keys", "audioui.poly-synth");
    expect(ids(chains.devices("keys"))).toEqual([
      "poly-synth-1",
      "compressor-2",
    ]);
    expect(chains.add("Keys", "audioui.nothing").ok).toBe(false);
  });

  it("make a drum rack with its starting kit, three pads", () => {
    const { chains } = setup();
    const made = chains.add("keys", DRUM_RACK_DEVICE);
    expect(made.ok).toBe(true);
    const rack = chains.devices("keys")[0]?.rack;
    expect(rack?.chains.map((chain) => chain.pad?.note)).toEqual([36, 38, 42]);
  });

  it("move, switch, set and remove a device, each one step of undo", () => {
    const { chains, history } = setup();
    chains.add("drums", "audioui.compressor");
    chains.add("drums", "audioui.compressor");
    expect(chains.move("drums", "compressor-2", 0).ok).toBe(true);
    expect(ids(chains.devices("drums"))).toEqual([
      "compressor-2",
      "compressor-1",
    ]);
    chains.toggle("drums", "compressor-1");
    expect(chains.devices("drums")[1]?.on).toBe(false);
    chains.set("drums", "compressor-1", { threshold: -90 });
    expect(chains.devices("drums")[1]?.state.threshold).toBe(-60);
    history.undo();
    expect(chains.devices("drums")[1]?.state.threshold).toBe(-18);
    chains.remove("drums", "compressor-2");
    expect(ids(chains.devices("drums"))).toEqual(["compressor-1"]);
    expect(chains.remove("drums", "compressor-2").ok).toBe(false);
  });

  it("group effects into a rack, whose chains, macros and mappings change one at a time", () => {
    const { chains } = setup();
    chains.add("drums", "audioui.compressor");
    const grouped = chains.group("drums", ["compressor-1"]);
    expect(grouped.ok).toBe(true);
    const rackId = String((grouped as Record<string, unknown>).id);
    expect(chains.devices("drums").map((each) => each.device)).toEqual([
      RACK_DEVICE,
    ]);
    chains.addChain("drums", rackId);
    const rack = () => chains.devices("drums")[0]?.rack;
    expect(rack()?.chains).toHaveLength(2);
    const second = rack()?.chains[1]?.id ?? "";
    chains.setChain("drums", rackId, second, {
      mix: { gain: 0.5 },
      name: "Wet",
      zone: { keys: [60, 72] },
    });
    expect(rack()?.chains[1]).toMatchObject({
      mix: { gain: 0.5, muted: false, pan: 0, soloed: false },
      name: "Wet",
      zone: { keys: [60, 72], velocity: [0, 1] },
    });
    expect(
      chains.map("drums", rackId, 0, {
        device: "compressor-1",
        max: 0.8,
        parameter: "threshold",
      }).ok
    ).toBe(true);
    chains.macro("drums", rackId, 0, 1.4);
    expect(rack()?.macros[0]).toMatchObject({
      mappings: [
        { device: "compressor-1", max: 0.8, min: 0, parameter: "threshold" },
      ],
      value: 1,
    });
    chains.unmap("drums", rackId, 0, "compressor-1", "threshold");
    expect(rack()?.macros[0]?.mappings).toEqual([]);
    chains.removeChain("drums", rackId, second);
    expect(rack()?.chains).toHaveLength(1);
  });

  it("put sounds on a drum rack's pads, move them and choke them", () => {
    const { chains } = setup();
    chains.add("keys", DRUM_RACK_DEVICE);
    const rackId = chains.devices("keys")[0]?.id ?? "";
    const pads = () => chains.devices("keys")[0]?.rack?.chains ?? [];
    chains.pad("keys", rackId, 39, {
      decay: 0.1,
      kind: "synth",
      tune: 2,
      voice: "snare",
    });
    expect(pads().map((chain) => chain.pad?.note)).toEqual([36, 38, 42, 39]);
    const kick = pads()[0]?.id ?? "";
    chains.movePad("keys", rackId, kick, 38);
    expect(pads()[0]?.pad?.note).toBe(38);
    expect(pads()[1]?.pad?.note).toBe(36);
    chains.choke("keys", rackId, kick, 1);
    expect(pads()[0]?.pad?.choke).toBe(1);
    chains.choke("keys", rackId, kick);
    expect(pads()[0]?.pad?.choke).toBeUndefined();
  });

  it("are read and changed by an agent", () => {
    const { chains } = setup();
    expect(chains.agent.actions).toContain("add");
    expect(
      chains.agent.call("add", ["Drums", "audioui.compressor"], AGENT).ok
    ).toBe(true);
    expect(
      chains.agent.call(
        "set",
        ["Drums", "compressor-1", "threshold", -6],
        AGENT
      ).ok
    ).toBe(true);
    expect(chains.devices("drums")[0]?.state.threshold).toBe(-6);
    const read = chains.agent.read() as {
      tracks: {
        devices: { device: string; id: string; on: boolean }[];
        name: string;
      }[];
    };
    expect(
      read.tracks.find((track) => track.name === "Drums")?.devices
    ).toEqual([{ device: "Compressor", id: "compressor-1", on: true }]);
  });
});

describe("inside a rack", () => {
  it("adds a device into a rack's chain, moves it there, and refuses an instrument in an effect rack", () => {
    const { chains } = setup();
    chains.add("drums", "audioui.compressor");
    const grouped = chains.group("drums", ["compressor-1"]);
    const rackId = String((grouped as Record<string, unknown>).id);
    const chainId = chains.devices("drums")[0]?.rack?.chains[0]?.id ?? "";
    const added = chains.add("drums", "audioui.compressor", {
      chain: chainId,
      index: 0,
      rack: rackId,
    });
    expect(added).toMatchObject({ id: "compressor-2", ok: true });
    const inside = () =>
      ids(chains.devices("drums")[0]?.rack?.chains[0]?.devices ?? []);
    expect(inside()).toEqual(["compressor-2", "compressor-1"]);
    chains.move("drums", "compressor-2", 1);
    expect(inside()).toEqual(["compressor-1", "compressor-2"]);
    expect(
      chains.add("keys", "audioui.poly-synth", {
        chain: chainId,
        rack: rackId,
      }).ok
    ).toBe(false);
  });

  it("changes a drum pad's sound, its tune and its decay held to their ranges", () => {
    const { chains } = setup();
    chains.add("keys", DRUM_RACK_DEVICE);
    const rack = chains.devices("keys")[0];
    const kick = rack?.rack?.chains[0]?.id ?? "";
    chains.changePad("keys", rack?.id, kick, { decay: 40, tune: 3 });
    expect(
      chains.devices("keys")[0]?.rack?.chains[0]?.pad?.sound
    ).toMatchObject({
      decay: 10,
      tune: 3,
    });
  });
});
