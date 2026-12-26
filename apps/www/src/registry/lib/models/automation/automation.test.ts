import { afterEach, describe, expect, it, jest } from "bun:test";
import type { ParameterDescriptor } from "@/engine/device";
import { levelAt } from "@/registry/primitives/envelope/geometry";
import { createClipboard } from "../clipboard";
import { createModelHistory } from "../history";
import { createMeter, lengthenTo } from "../meter";
import type { ChangeOrigin } from "../parameter";
import { createSelection } from "../selection";
import { createSequence } from "../sequence";
import { createTracks, TRACK_HEIGHT } from "../tracks";
import { createTransport, type Transport } from "../transport";
import {
  createAutomation,
  curveThrough,
  handOf,
  movedClips,
  positionAt,
  positionOfNumber,
} from ".";
import { heldTolerance, thinned } from "./line";

const AGENT = { reason: "agent", source: "agent" } as const;

const VOLUME: ParameterDescriptor = {
  default: 0,
  id: "volume",
  label: "Volume",
  max: 6,
  min: -70,
  step: 0.1,
  unit: "dB",
};
const PAN: ParameterDescriptor = {
  anchor: 0,
  default: 0,
  id: "pan",
  label: "Pan",
  max: 50,
  min: -50,
  step: 1,
};
const CUTOFF: ParameterDescriptor = {
  default: 20_000,
  id: "cutoff",
  label: "Cutoff",
  max: 20_000,
  min: 20,
  scale: "log",
  unit: "Hz",
};
const REVERB: ParameterDescriptor = {
  default: false,
  id: "reverb",
  kind: "toggle",
  label: "Reverb",
};

/** Two tracks of eight bars: drums, with a reverb switch, and keys, with a cutoff, which sweeps up through the chorus; a control held writes where `position` says while `writes` does. */
function song(
  writing: {
    follows?: boolean;
    /** Written past the end, the arrangement lasts until there, one step with what is written. */
    lengthens?: boolean;
    position?: () => number;
    transport?: Transport;
    writes?: () => boolean;
  } = {}
) {
  const meter = createMeter({ length: 32 });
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
    {
      items: [
        { id: "beat", lane: "drums", length: 32, name: "Beat", start: 0 },
        { id: "chords", lane: "keys", length: 16, name: "Chords", start: 16 },
      ],
      places: meter,
    }
  );
  const points = createSequence(
    {
      id: "automation",
      kind: "points",
      label: "Automation",
      length: 32,
      step: 0.25,
    },
    {
      items: [
        { id: "low", lane: "keys/cutoff", length: 0, start: 16, value: 200 },
        {
          id: "high",
          lane: "keys/cutoff",
          length: 0,
          start: 24,
          value: 20_000,
        },
      ],
      places: meter,
    }
  );
  const selection = createSelection({ places: meter, points, sequence });
  const clipboard = createClipboard({ trackName: points.laneName });
  const history = createModelHistory();
  const tracks = createTracks({
    automation: points,
    batch: history.batch,
    initial: [
      { id: "drums", parameters: [REVERB] },
      {
        automation: ["cutoff"],
        automationShown: true,
        id: "keys",
        parameters: [CUTOFF],
      },
    ],
    parameters: [VOLUME, PAN],
    selection,
    sequence,
  });
  history.track(tracks);
  history.track(sequence);
  history.track(points);
  const { follows, lengthens, ...rest } = writing;
  if (lengthens) {
    history.track(meter);
  }
  const automation = createAutomation({
    clipboard,
    places: meter,
    selection,
    sequence: points,
    tracks,
    ...(follows ? { clips: sequence, join: history.join } : {}),
    ...(lengthens
      ? {
          batch: history.batch,
          lengthen: (end: number, origin: ChangeOrigin) =>
            lengthenTo(meter, end, origin),
        }
      : {}),
    ...rest,
  });
  const stopFollowing = follows ? automation.follow() : undefined;
  return {
    automation,
    clipboard,
    history,
    meter,
    points,
    selection,
    sequence,
    stopFollowing,
    tracks,
  };
}

/** A lane's height at a place, from 0 to 1 of its parameter's travel. */
const heightOf = (
  automation: ReturnType<typeof song>["automation"],
  lane: string,
  at: number
) =>
  positionAt(
    automation.points(lane),
    at,
    automation.laneOf(lane)?.parameter as ParameterDescriptor
  );
/** A lane's points as `[start, value]`, the values rounded. */
const placesOf = (
  automation: ReturnType<typeof song>["automation"],
  lane = "keys/cutoff"
) =>
  automation
    .points(lane)
    .map((point) => [point.start, Math.round(point.value ?? 0)]);

describe("the automation", () => {
  it("has a lane of points for each parameter of each track, the ones shown under it", () => {
    const { automation, points } = song();
    expect(points.lanes({ hidden: true }).map((lane) => lane.label)).toEqual([
      "Drums, Volume",
      "Drums, Pan",
      "Drums, Reverb",
      "Keys, Cutoff",
      "Keys, Volume",
      "Keys, Pan",
    ]);
    expect(points.lanes().map((lane) => lane.label)).toEqual(["Keys, Cutoff"]);
    expect(automation.lanes("keys").map((lane) => lane.id)).toEqual([
      "keys/cutoff",
    ]);
    expect(automation.laneOf("keys, cutoff")?.parameter).toBe(CUTOFF);
    expect(automation.laneOf({ parameter: "Reverb", track: "Drums" })?.id).toBe(
      "drums/reverb"
    );
  });

  it("shows a track's lanes, one for its first parameter when it has none, and hides them", () => {
    const { automation, tracks } = song();
    tracks.fold("Drums", true);
    expect(automation.show("Drums", undefined, AGENT)).toMatchObject({
      ok: true,
      shown: true,
    });
    const drums = tracks.trackOf("drums");
    expect(drums?.automation).toEqual(["volume"]);
    expect(drums?.folded).toBe(false);
    expect(automation.show(["Drums", "Keys"])).toMatchObject({ shown: false });
    expect(tracks.get().map((track) => track.automationShown)).toEqual([
      false,
      false,
    ]);
  });

  it("adds a lane for a parameter, the next one free when it names none, and gives a lane another", () => {
    const { automation, tracks } = song();
    expect(automation.add(undefined, "Keys", AGENT)).toMatchObject({
      lanes: ["Keys, Volume"],
      ok: true,
    });
    expect(automation.add("pan", "Keys").ok).toBe(true);
    expect(tracks.trackOf("keys")?.automation).toEqual([
      "cutoff",
      "volume",
      "pan",
    ]);
    const unknown = automation.add("Drive", "Keys");
    expect(unknown.ok ? "" : unknown.error).toBe(
      'Keys has no parameter "Drive". It has Volume, Pan, Cutoff.'
    );
    // The lane shows the pan's points; the cutoff's stay, and a lane showing the pan goes.
    expect(automation.choose("Keys, Volume", "Pan").ok).toBe(true);
    expect(tracks.trackOf("keys")?.automation).toEqual(["cutoff", "pan"]);
    expect(automation.points("keys/cutoff")).toHaveLength(2);
  });

  it("hides a lane, its points staying, and the track shows none once the last is gone", () => {
    const { automation, tracks } = song();
    expect(automation.hideLane("Keys, Cutoff", AGENT)).toMatchObject({
      hidden: ["Keys, Cutoff"],
      ok: true,
    });
    expect(tracks.trackOf("keys")?.automationShown).toBe(false);
    expect(automation.points("keys/cutoff")).toHaveLength(2);
  });

  it("gives lanes a height held to a track's, the selected ones when it names none, auto taking it back, which an agent reads, a step each", () => {
    const { automation, history, selection, tracks } = song();
    automation.add("pan", "Keys");
    expect(automation.resize("Keys, Cutoff", 101, AGENT)).toEqual({
      height: 104,
      lanes: ["Keys, Cutoff"],
      ok: true,
    });
    expect(automation.laneOf("keys/cutoff")?.height).toBe(104);
    expect(automation.laneOf("keys/pan")?.height).toBeUndefined();
    expect(automation.agent.read()).toMatchObject({
      tracks: [{ track: "Drums" }, { heights: { "Keys, Cutoff": 104 } }],
    });
    selection.select("5.1", "7.1", ["Keys, Cutoff", "Keys, Pan"], AGENT);
    expect(automation.resize(undefined, 999)).toMatchObject({
      height: TRACK_HEIGHT.max,
      lanes: ["Keys, Cutoff", "Keys, Pan"],
    });
    expect(tracks.trackOf("keys")?.automationHeights).toEqual({
      cutoff: TRACK_HEIGHT.max,
      pan: TRACK_HEIGHT.max,
    });
    expect(automation.resize(["Keys, Cutoff", "Keys, Pan"], "auto").ok).toBe(
      true
    );
    expect(tracks.trackOf("keys")).not.toHaveProperty("automationHeights");
    history.undo();
    expect(automation.laneOf("keys/pan")?.height).toBe(TRACK_HEIGHT.max);
    expect(automation.resize("Keys, Cutoff", "tall")).toEqual({
      error: `A height is a number of px from ${TRACK_HEIGHT.min} to ${TRACK_HEIGHT.max}, or "auto", not "tall".`,
      ok: false,
    });
    // A selection on tracks names no lane.
    selection.select("5.1", "7.1", ["Drums"]);
    expect(automation.resize(undefined, 80)).toEqual({
      error: "No automation lane is selected: name one.",
      ok: false,
    });
  });

  it("reads the line through its parameter's travel, flat past its ends, a switch by steps", () => {
    const { automation } = song();
    // On a log scale, halfway between 200 Hz and 20 kHz in time is 2 kHz.
    expect(automation.valueAt("keys/cutoff", 20)).toBeCloseTo(2000, 0);
    expect(automation.valueAt("keys/cutoff", 4)).toBe(200);
    expect(automation.valueAt("keys/cutoff", 30)).toBe(20_000);
    expect(automation.valueAt("keys/volume", 8)).toBe(0);
    automation.put("Drums, Reverb", 4, "on");
    automation.put("Drums, Reverb", 12, false);
    expect(automation.valueAt("drums/reverb", 2)).toBe(1);
    expect(automation.valueAt("drums/reverb", 11.9)).toBe(1);
    expect(automation.valueAt("drums/reverb", 12)).toBe(0);
  });

  it("bends a segment through a height at any share of its length", () => {
    const curve = curveThrough(0.2, 0.8, 0.25, 0.6) as number;
    expect(curve).toBeLessThan(0);
    expect(
      levelAt({ curve, x: 0, y: 0.2 }, { x: 1, y: 0.8 }, 0.25)
    ).toBeCloseTo(0.6, 4);
    expect(curveThrough(0.2, 0.8, 0.5, 0.5)).toBeCloseTo(0, 4);
    expect(curveThrough(0.5, 0.5, 0.5, 0.9)).toBeNull();
  });

  it("puts a point where the line is, changing nothing, or at a value, anywhere in time", () => {
    const { automation } = song();
    const put = automation.put("Keys, Cutoff", "6.1.1", undefined, AGENT);
    expect(put).toMatchObject({ at: "6.1.1", ok: true, value: "2 kHz" });
    expect(automation.valueAt("keys/cutoff", 18)).toBeCloseTo(632, 0);
    expect(automation.put("Keys, Volume", 3.1, "-6 dB")).toMatchObject({
      value: "-6.0 dB",
    });
    expect(automation.points("keys/volume")[0]?.start).toBe(3.1);
    const past = automation.put("Keys, Volume", 40);
    expect(past.ok ? "" : past.error).toBe(
      "11.1.1 is past the arrangement's end, 9.1.1."
    );
    const wrong = automation.put("Keys, Volume", 4, "loud");
    expect(wrong.ok ? "" : wrong.error).toBe(
      'Volume takes a number in dB from -70 to 6, or text such as "0.0 dB". "loud" is not.'
    );
  });

  it("moves a point no further than the points beside it, bends the line leaving it, and takes it off", () => {
    const { automation } = song();
    expect(
      automation.move("low", { at: 28, value: 1000 }, AGENT)
    ).toMatchObject({ at: "7.1.1", ok: true, value: "1 kHz" });
    expect(
      automation.move({ at: 24, lane: "Keys, Cutoff" }, { value: 1e6 })
    ).toMatchObject({ value: "20 kHz" });
    expect(automation.bend("low", 2)).toMatchObject({ curve: 1, ok: true });
    expect(automation.bend("low", 0.001)).toMatchObject({ curve: 0 });
    expect(automation.points("keys/cutoff")[0]?.curve).toBeUndefined();
    expect(automation.remove(["low", "high"]).ok).toBe(true);
    expect(automation.points("keys/cutoff")).toEqual([]);
    const gone = automation.remove("low");
    expect(gone.ok ? "" : gone.error).toBe(
      'No point is "low": name one by its id, or as { lane, at }. Read the automation for them.'
    );
  });

  it("makes a drag one step of undo, and drops it whole when it is canceled", () => {
    const { automation, history } = song();
    automation.begin({ source: "mouse" });
    const put = automation.put("keys/cutoff", 20);
    automation.move(put.ok ? (put.point as string) : "", { value: 4000 });
    automation.end();
    expect(automation.points("keys/cutoff")).toHaveLength(3);
    history.undo();
    expect(automation.points("keys/cutoff")).toHaveLength(2);
    automation.begin({ source: "mouse" });
    automation.move("low", { at: 18, value: 400 });
    automation.cancel();
    expect(automation.points("keys/cutoff")[0]).toMatchObject({
      start: 16,
      value: 200,
    });
    // No step was made: the drag undone is still there to redo.
    history.redo();
    expect(automation.points("keys/cutoff")).toHaveLength(3);
  });

  it("says the lane the keys are on and their point, which an agent reads and names", () => {
    const { automation } = song();
    const heard: unknown[] = [];
    automation.subscribe((change) => heard.push(change.value));
    expect(automation.edit("Keys, Cutoff", "5.1", AGENT).ok).toBe(true);
    expect(automation.editing()).toEqual({ lane: "keys/cutoff", point: "low" });
    expect(automation.agent.read()).toMatchObject({
      editing: {
        lane: "Keys, Cutoff",
        point: { at: "5.1.1", id: "low", value: "200 Hz" },
      },
    });
    expect(heard).toEqual([{ lane: "keys/cutoff", point: "low" }]);
    const wrong = automation.agent.call(
      "edit",
      ["Drums, Volume", "low"],
      AGENT
    );
    expect(wrong.ok ? "" : wrong.error).toBe(
      'No point is "low": name one by its id, or as { lane, at }. Read the automation for them.'
    );
    automation.edit();
    expect(automation.agent.read()).not.toHaveProperty("editing");
  });

  it("clears a lane in one step of undo", () => {
    const { automation, history } = song();
    expect(automation.clear("Keys, Cutoff", AGENT)).toMatchObject({
      cleared: ["Keys, Cutoff"],
      points: 2,
    });
    expect(automation.points("keys/cutoff")).toEqual([]);
    history.undo();
    expect(automation.points("keys/cutoff")).toHaveLength(2);
  });

  it("goes with its track: deleted in one step, copied onto the copy's lanes with its own parameters", () => {
    const { automation, history, points, tracks } = song();
    tracks.duplicate("Keys");
    const copy = tracks.trackOf("Keys 2");
    expect(copy?.parameters).toEqual([CUTOFF]);
    expect(automation.points(`${copy?.id}/cutoff`)).toHaveLength(2);
    tracks.remove("Keys");
    expect(points.get().filter((item) => item.lane === "keys/cutoff")).toEqual(
      []
    );
    history.undo();
    expect(automation.points("keys/cutoff")).toHaveLength(2);
  });

  it("is read by an agent in bars and in each parameter's unit", () => {
    const { automation } = song();
    expect(automation.agent.read()).toEqual({
      tracks: [
        {
          lanes: [],
          parameters: ["Volume", "Pan", "Reverb"],
          shown: false,
          track: "Drums",
        },
        {
          automation: [
            {
              lane: "Keys, Cutoff",
              now: "200 Hz",
              points: [
                { at: "5.1.1", id: "low", value: "200 Hz" },
                { at: "7.1.1", id: "high", value: "20 kHz" },
              ],
            },
          ],
          lanes: ["Keys, Cutoff"],
          parameters: ["Volume", "Pan", "Cutoff"],
          shown: true,
          track: "Keys",
        },
      ],
    });
    expect(
      automation.agent.call("put", ["Keys, Pan", "2.1.1", -20], AGENT)
    ).toMatchObject({ ok: true, value: "-20" });
  });
});

describe("a stretch selected on automation lanes", () => {
  it("is that lane's, never the tracks' as well, and goes to its track when the lane hides", () => {
    const { automation, selection, tracks } = song();
    expect(selection.select("5.1", "7.1", ["Keys, Cutoff"], AGENT).ok).toBe(
      true
    );
    expect(selection.get().tracks).toEqual(["keys/cutoff"]);
    expect(selection.agent.read()).toMatchObject({
      selection: { range: "5.1.1 to 7.1.1", tracks: ["Keys, Cutoff"] },
    });
    expect(tracks.selected()).toEqual(["keys"]);
    expect(selection.select("5.1", "7.1", ["Keys", "Keys, Cutoff"])).toEqual({
      error: "A selection is on tracks or on automation lanes, not on both.",
      ok: false,
    });
    // A drag from the lane onto a track stays on the lane.
    selection.extendTo("8.1", "Drums");
    expect(selection.get()).toMatchObject({
      head: { at: 28, track: "keys/cutoff" },
      range: [16, 28],
      tracks: ["keys/cutoff"],
    });
    automation.show("Keys", false);
    expect(selection.get().tracks).toEqual(["keys"]);
  });

  it("copies its points with the line's values at its edges, and pastes them over another stretch in one step", () => {
    const { automation, clipboard, history, selection } = song();
    const height = (at: number) => heightOf(automation, "keys/cutoff", at);
    const was = [17, 18, 19].map(height);
    selection.select("5.1", "6.1", ["Keys, Cutoff"]);
    expect(automation.agent.call("copy", [], AGENT)).toMatchObject({
      copied: "5.1.1 to 6.1.1",
      lanes: ["Keys, Cutoff"],
      ok: true,
      points: 2,
    });
    expect(clipboard.agent.read()).toMatchObject({
      copied: { points: 2, tracks: ["Keys, Cutoff"] },
    });
    selection.place("7.1", "Keys, Cutoff");
    expect(automation.paste(undefined, AGENT)).toMatchObject({
      ok: true,
      pasted: "7.1.1 to 8.1.1",
    });
    for (const [index, at] of [25, 26, 27].entries()) {
      expect(height(at)).toBeCloseTo(was[index] as number, 3);
    }
    // The line height it is kept, and jumps into the copy.
    expect(height(20)).toBeGreaterThan(was[2] as number);
    expect(selection.get()).toMatchObject({
      range: [24, 28],
      tracks: ["keys/cutoff"],
    });
    history.undo();
    expect(placesOf(automation)).toEqual([
      [16, 200],
      [24, 20_000],
    ]);
  });

  it("pastes another parameter's points at the same heights of its travel", () => {
    const { automation, selection } = song();
    automation.add("Volume", "Keys");
    selection.select("5.1", "6.1", ["Keys, Cutoff"]);
    automation.copy();
    selection.place("2.1", "Keys, Volume");
    expect(automation.paste().ok).toBe(true);
    for (const at of [0.5, 2, 3.5]) {
      expect(heightOf(automation, "keys/volume", 4 + at)).toBeCloseTo(
        heightOf(automation, "keys/cutoff", 16 + at),
        2
      );
    }
  });

  it("erases its points, a point left at each edge with the line's value there, and cuts them", () => {
    const { automation, clipboard, selection } = song();
    selection.select("2.1", "4.1", ["Keys, Cutoff"]);
    expect(automation.erase()).toEqual({
      error: "No point is between 2.1.1 to 4.1.1 on the lanes selected.",
      ok: false,
    });
    selection.select("4.1", "6.1", ["Keys, Cutoff"]);
    const edge = Math.round(automation.valueAt("keys/cutoff", 20));
    expect(automation.agent.call("cut", [], AGENT).ok).toBe(true);
    expect(placesOf(automation)).toEqual([
      [12, 200],
      [20, edge],
      [24, 20_000],
    ]);
    expect(
      clipboard.get()?.points?.map((point) => [point.start, point.value])
    ).toEqual([
      [0, 200],
      [4, 200],
      [8, expect.closeTo(edge, 0)],
    ]);
  });

  it("duplicates it right after itself, over what is there, and selects the copy", () => {
    const { automation, selection } = song();
    selection.select("5.1", "6.1", ["Keys, Cutoff"]);
    const was = heightOf(automation, "keys/cutoff", 18);
    expect(automation.agent.call("duplicate", [], AGENT)).toEqual({
      duplicated: "6.1.1 to 7.1.1",
      ok: true,
    });
    expect(heightOf(automation, "keys/cutoff", 22)).toBeCloseTo(was, 3);
    expect(selection.get().range).toEqual([20, 24]);
    // The sweep's top is still there, after the copy.
    expect(automation.valueAt("keys/cutoff", 24.5)).toBe(20_000);
  });

  it("raises the line in it, a point at each edge, a drag going from where it began in one step", () => {
    const { automation, history, selection } = song();
    selection.select("5.1", "7.1", ["Keys, Cutoff"]);
    const was = heightOf(automation, "keys/cutoff", 20);
    automation.begin({ source: "mouse" });
    automation.raise(-0.1);
    automation.raise(-0.25);
    automation.end();
    expect(heightOf(automation, "keys/cutoff", 20)).toBeCloseTo(was - 0.25, 2);
    // The line outside is where it was: it jumps at each edge.
    expect(automation.valueAt("keys/cutoff", 12)).toBe(200);
    expect(automation.valueAt("keys/cutoff", 26)).toBe(20_000);
    expect(automation.points("keys/cutoff")).toHaveLength(4);
    history.undo();
    expect(placesOf(automation)).toEqual([
      [16, 200],
      [24, 20_000],
    ]);
  });

  it("moves its points together, the stretch with them, no further than the points beside", () => {
    const { automation, selection } = song();
    selection.select("5.1", "6.1", ["Keys, Cutoff"]);
    expect(automation.agent.call("shift", ["4.1"], AGENT)).toEqual({
      moved: "4.1.1 to 5.1.1",
      ok: true,
    });
    expect(placesOf(automation)).toEqual([
      [12, 200],
      [24, 20_000],
    ]);
    // No further than the sweep's top.
    automation.shift("8.1", 0);
    expect(placesOf(automation)).toEqual([
      [24, 200],
      [24, 20_000],
    ]);
    expect(selection.get().range).toEqual([24, 28]);
    // Both are in it now: the low one goes up, the top stays at the top.
    automation.shift("7.1", 0.1);
    const [low, high] = automation.points("keys/cutoff");
    expect(positionOfNumber(CUTOFF, low?.value ?? 0)).toBeCloseTo(
      1 / 3 + 0.1,
      2
    );
    expect(high?.value).toBe(20_000);
  });
});

describe("a stretch shaped or simplified", () => {
  it("puts a shape in it from the lowest value to the highest, a turn each, the line kept on either side, one step", () => {
    const { automation, history, selection } = song();
    selection.select("2.1", "4.1", ["Keys, Cutoff"], AGENT);
    expect(automation.agent.call("shape", ["square", 2], AGENT)).toMatchObject({
      ok: true,
    });
    expect(placesOf(automation)).toEqual([
      [4, 200],
      [4, 20_000],
      [6, 20_000],
      [6, 20],
      [8, 20],
      [8, 20_000],
      [10, 20_000],
      [10, 20],
      [12, 20],
      [12, 200],
      [16, 200],
      [24, 20_000],
    ]);
    history.undo();
    expect(automation.shape("wobble").ok).toBe(false);
    expect(automation.shape("rampUp").ok).toBe(true);
    expect(placesOf(automation).slice(0, 3)).toEqual([
      [4, 200],
      [4, 20],
      [12, 20_000],
    ]);
  });

  it("stretches its line up from its lowest and tilts it from an edge, held to the travel, in a gesture from where it began", () => {
    const { automation, selection } = song();
    automation.add("pan", "Keys");
    automation.drawLine("Keys, Pan", [
      { at: 16, value: -50 },
      { at: 20, value: 0 },
      { at: 24, value: -50 },
    ]);
    selection.select("5.1", "7.1", ["Keys, Pan"], AGENT);
    expect(automation.agent.call("scale", [0.5], AGENT)).toMatchObject({
      ok: true,
    });
    expect(placesOf(automation, "keys/pan").find(([at]) => at === 20)).toEqual([
      20, 25,
    ]);
    automation.begin();
    automation.tilt("end", 0.5);
    automation.tilt("end", 0.25);
    automation.end();
    expect(placesOf(automation, "keys/pan").find(([at]) => at === 20)).toEqual([
      20, 38,
    ]);
    expect(automation.tilt("middle", 0.5).ok).toBe(false);
  });

  it("simplifies its line: a point near the straight line between those kept taken out, one step", () => {
    const { automation, history, selection } = song();
    automation.drawLine("Keys, Cutoff", [
      { at: 16, value: 200 },
      { at: 18, value: 201 },
      { at: 20, value: 202 },
      { at: 24, value: 20_000 },
    ]);
    const before = placesOf(automation).length;
    selection.select("5.1", "7.1", ["Keys, Cutoff"], AGENT);
    expect(automation.agent.call("simplify", [], AGENT)).toMatchObject({
      ok: true,
    });
    expect(placesOf(automation).length).toBeLessThan(before);
    history.undo();
    expect(placesOf(automation).length).toBe(before);
  });
});

describe("the draw mode", () => {
  it("is turned on and off, which an agent reads", () => {
    const { automation } = song();
    const heard: unknown[] = [];
    automation.subscribe((change) => heard.push(change.value));
    expect(automation.agent.call("draw", [], AGENT)).toEqual({
      drawing: true,
      ok: true,
    });
    expect(automation.drawing()).toBe(true);
    expect(automation.agent.read()).toMatchObject({ drawing: true });
    automation.draw(false);
    expect(automation.agent.read()).not.toHaveProperty("drawing");
    expect(heard).toEqual([true, false]);
    expect(automation.draw("yes").ok).toBe(false);
  });

  it("draws a line through places and values over the stretch they span, the line kept on either side, a drag one step", () => {
    const { automation, history } = song();
    automation.begin({ source: "mouse" });
    automation.drawLine("Keys, Cutoff", [
      { at: 18, value: 1000 },
      { at: 20, value: 1000 },
    ]);
    // The drag goes on: drawn again from where it began.
    expect(
      automation.agent.call(
        "drawLine",
        [
          "Keys, Cutoff",
          [
            { at: "5.3", value: 1000 },
            { at: "6.1", value: 1000 },
            { at: "6.1", value: "2 kHz" },
            { at: "6.3", value: "2 kHz" },
          ],
        ],
        AGENT
      )
    ).toEqual({ drawn: "5.3.1 to 6.3.1", lane: "Keys, Cutoff", ok: true });
    automation.end();
    expect(placesOf(automation)).toEqual([
      [16, 200],
      [18, 632],
      [18, 1000],
      [20, 1000],
      [20, 2000],
      [22, 2000],
      [22, 6325],
      [24, 20_000],
    ]);
    history.undo();
    expect(placesOf(automation)).toEqual([
      [16, 200],
      [24, 20_000],
    ]);
    expect(automation.drawLine("Keys, Cutoff", []).ok).toBe(false);
  });
});

describe("a lane's hand", () => {
  it("is its line, overridden, written by a control held, or let go latched", () => {
    const at = (held: boolean, played: boolean, released: boolean) =>
      handOf({ held, played, released });
    expect(at(false, false, false)).toBe("line");
    expect(at(false, true, false)).toBe("override");
    expect(at(true, true, false)).toBe("writing");
    expect(at(true, true, true)).toBe("latched");
  });

  it("follows a control moved without writing: overridden until re-enabled", () => {
    const { automation } = song();
    expect(automation.hand("keys/cutoff")).toBe("line");
    automation.touch("Keys, Cutoff", 1000);
    expect(automation.hand("keys/cutoff")).toBe("override");
    automation.release("Keys, Cutoff");
    expect(automation.hand("keys/cutoff")).toBe("override");
    automation.reenable("Keys, Cutoff");
    expect(automation.hand("keys/cutoff")).toBe("line");
  });
});

describe("a control moved by hand", () => {
  afterEach(() => jest.useRealTimers());

  /** A song whose controls write while `writing.on`, where `writing.at` says the transport is. */
  const recorded = () => {
    const writing = { at: 0, on: true };
    const made = song({
      position: () => writing.at,
      writes: () => writing.on,
    });
    return { ...made, writing };
  };

  it("plays its value in place of the line until it is put back, no step of undo, as an agent reads and asks", () => {
    const { automation, history } = song();
    expect(
      automation.agent.call("touch", ["Keys, Cutoff", "1 kHz"], AGENT)
    ).toMatchObject({
      held: expect.any(String),
      lane: "Keys, Cutoff",
      ok: true,
    });
    expect(automation.held("keys/cutoff")).toBe(1000);
    expect(placesOf(automation)).toEqual([
      [16, 200],
      [24, 20_000],
    ]);
    expect(history.canUndo()).toBe(false);
    // Let go, it stays played by hand.
    automation.release("Keys, Cutoff");
    automation.touch("Drums, Volume", -6);
    expect(automation.agent.read()).toMatchObject({
      held: [
        { lane: "Keys, Cutoff", value: expect.any(String) },
        { lane: "Drums, Volume", value: "-6.0 dB" },
      ],
    });
    expect(automation.agent.call("reenable", ["Keys, Cutoff"], AGENT)).toEqual({
      lanes: ["Keys, Cutoff"],
      ok: true,
    });
    expect(automation.held("keys/cutoff")).toBeUndefined();
    expect(automation.reenable()).toEqual({
      lanes: ["Drums, Volume"],
      ok: true,
    });
    expect(automation.agent.read()).not.toHaveProperty("held");
    expect(automation.touch("Keys, Cutoff", "loud").ok).toBe(false);
  });

  it("writes the line where the transport goes while it writes, the line back after its release, thinned, one step", () => {
    const { automation, history, writing } = recorded();
    writing.at = 17;
    expect(automation.touch("Keys, Cutoff", 1000)).toMatchObject({
      ok: true,
      writes: expect.any(String),
    });
    expect(automation.held("keys/cutoff")).toBe(1000);
    for (const at of [17.5, 18]) {
      writing.at = at;
      automation.touch("Keys, Cutoff", 1000);
    }
    writing.at = 19;
    automation.touch("Keys, Cutoff", 3000);
    expect(automation.agent.read()).toMatchObject({
      held: [{ lane: "Keys, Cutoff", writes: true }],
    });
    writing.at = 20;
    expect(automation.release()).toEqual({
      lanes: ["Keys, Cutoff"],
      ok: true,
    });
    // The point at 17.5 thinned out; at 20 the line goes back to what it held.
    expect(placesOf(automation)).toEqual([
      [16, 200],
      [17, 356],
      [17, 1000],
      [18, 1000],
      [19, 3000],
      [20, 3000],
      [20, 2000],
      [24, 20_000],
    ]);
    expect(automation.held("keys/cutoff")).toBeUndefined();
    history.undo();
    expect(placesOf(automation)).toEqual([
      [16, 200],
      [24, 20_000],
    ]);
  });

  it("writes on where it does not move, and a turn of the loop ends the stretch written, a step each", () => {
    jest.useFakeTimers();
    const { automation, history, writing } = recorded();
    writing.at = 20;
    automation.touch("Drums, Volume", -6);
    // Held still, it writes as the transport goes.
    writing.at = 22;
    jest.advanceTimersByTime(20);
    writing.at = 1;
    jest.advanceTimersByTime(20);
    writing.at = 2;
    automation.release("Drums, Volume");
    expect(placesOf(automation, "drums/volume")).toEqual([
      [1, 0],
      [1, -6],
      [2, -6],
      [2, 0],
      [20, 0],
      [20, -6],
      [22, -6],
      [22, 0],
    ]);
    history.undo();
    expect(placesOf(automation, "drums/volume")).toEqual([
      [20, 0],
      [20, -6],
      [22, -6],
      [22, 0],
    ]);
  });

  it("stops writing once the recording stops, played by hand from then, what was written a step", () => {
    jest.useFakeTimers();
    const { automation, history, writing } = recorded();
    writing.at = 4;
    automation.touch("Drums, Volume", -12);
    writing.at = 5;
    jest.advanceTimersByTime(20);
    writing.at = 6;
    writing.on = false;
    jest.advanceTimersByTime(20);
    expect(automation.agent.read()).toMatchObject({
      held: [{ lane: "Drums, Volume", value: "-12.0 dB" }],
    });
    expect(automation.held("drums/volume")).toBe(-12);
    expect(automation.hand("drums/volume")).toBe("override");
    expect(placesOf(automation, "drums/volume")).toEqual([
      [4, 0],
      [4, -12],
      [5, -12],
      [5, 0],
    ]);
    history.undo();
    expect(placesOf(automation, "drums/volume")).toEqual([]);
  });

  it("latched, writes on after its release until the writing stops, then its line comes back, one step", () => {
    jest.useFakeTimers();
    const { automation, history, writing } = recorded();
    expect(automation.agent.call("latch", [true], AGENT)).toEqual({
      latch: true,
      ok: true,
    });
    expect(automation.agent.read()).toMatchObject({ latch: true });
    writing.at = 4;
    automation.touch("Drums, Volume", -12);
    expect(automation.hand("drums/volume")).toBe("writing");
    writing.at = 5;
    expect(automation.release("Drums, Volume")).toEqual({
      latched: ["Drums, Volume"],
      ok: true,
    });
    expect(automation.hand("drums/volume")).toBe("latched");
    expect(automation.agent.read()).toMatchObject({
      held: [{ lane: "Drums, Volume", latched: true, writes: true }],
    });
    // Let go, it writes on as the transport goes.
    writing.at = 7;
    jest.advanceTimersByTime(20);
    writing.at = 8;
    writing.on = false;
    jest.advanceTimersByTime(20);
    expect(placesOf(automation, "drums/volume")).toEqual([
      [4, 0],
      [4, -12],
      [7, -12],
      [7, 0],
    ]);
    expect(automation.held("drums/volume")).toBeUndefined();
    expect(automation.hand("drums/volume")).toBe("line");
    history.undo();
    expect(placesOf(automation, "drums/volume")).toEqual([]);
  });

  it("switched off while a control let go writes on, stops it there, its line back", () => {
    jest.useFakeTimers();
    const { automation, writing } = recorded();
    automation.latch(true);
    writing.at = 4;
    automation.touch("Drums, Volume", -12);
    writing.at = 5;
    automation.release();
    writing.at = 6;
    jest.advanceTimersByTime(20);
    expect(automation.latch()).toEqual({ latch: false, ok: true });
    writing.at = 9;
    jest.advanceTimersByTime(20);
    expect(placesOf(automation, "drums/volume")).toEqual([
      [4, 0],
      [4, -12],
      [6, -12],
      [6, 0],
    ]);
    expect(automation.held("drums/volume")).toBeUndefined();
    expect(automation.latch("on").ok).toBe(false);
  });

  it("written past the arrangement's end, drawn up to there as it goes, makes the arrangement last until it ends once its stretch closes, one step", () => {
    jest.useFakeTimers();
    const writing = { at: 30, on: true };
    const { automation, history, meter } = song({
      lengthens: true,
      position: () => writing.at,
      writes: () => writing.on,
    });
    automation.touch("Drums, Volume", -12);
    writing.at = 31;
    jest.advanceTimersByTime(20);
    writing.at = 34;
    jest.advanceTimersByTime(20);
    expect(placesOf(automation, "drums/volume").at(-1)?.[0]).toBe(32);
    writing.at = 35;
    automation.release();
    expect(meter.length()).toBe(36);
    expect(placesOf(automation, "drums/volume")).toEqual([
      [30, 0],
      [30, -12],
      [35, -12],
      [35, 0],
    ]);
    history.undo();
    expect(meter.length()).toBe(32);
    expect(placesOf(automation, "drums/volume")).toEqual([]);
  });

  /** The song on a transport, its controls writing while it plays; `run` lets so many seconds go by, a millisecond at a time. */
  const played = () => {
    jest.useFakeTimers();
    let now = 0;
    const transport = createTransport({ clock: () => now, returns: true });
    const made = song({
      follows: true,
      transport,
      writes: () => transport.state().playing,
    });
    const run = (seconds: number) => {
      for (let left = Math.round(seconds * 1000); left > 0; left -= 1) {
        now += 0.001;
        jest.advanceTimersByTime(1);
      }
    };
    return { ...made, run, transport };
  };

  /** What the volume of the drums holds, its places to the thousandth of a beat. */
  const volumeOf = (automation: ReturnType<typeof song>["automation"]) =>
    placesOf(automation, "drums/volume").map(([at, value]) => [
      Math.round((at as number) * 1000) / 1000,
      value,
    ]);

  it("held as the loop turns, writes to its end and on from its start, nothing of the line left there", () => {
    const { automation, history, run, transport } = played();
    transport.loop(4, 8);
    transport.seek(4);
    transport.play();
    run(1.007);
    automation.touch("Drums, Volume", -6);
    // A second and a half: a half past the turn.
    run(1.5);
    automation.release();
    expect(volumeOf(automation)).toEqual([
      [4, 0],
      [4, -6],
      [5.014, -6],
      [5.014, 0],
      [6.014, 0],
      [6.014, -6],
      [8, -6],
      [8, 0],
    ]);
    history.undo();
    expect(volumeOf(automation)).toEqual([
      [6.014, 0],
      [6.014, -6],
      [8, -6],
      [8, 0],
    ]);
  });

  it("the transport moved, ends its stretch where it had come and writes on where it goes, the line between kept", () => {
    const { automation, history, run, transport } = played();
    transport.play();
    run(1);
    automation.touch("Drums, Volume", -6);
    run(0.507);
    transport.seek(24);
    run(0.5);
    automation.release();
    expect(volumeOf(automation)).toEqual([
      [2, 0],
      [2, -6],
      [3.014, -6],
      [3.014, 0],
      [24, 0],
      [24, -6],
      [25, -6],
      [25, 0],
    ]);
    history.undo();
    expect(volumeOf(automation)).toEqual([
      [2, 0],
      [2, -6],
      [3.014, -6],
      [3.014, 0],
    ]);
  });

  it("held before the recording starts, writes from its start though it does not move again", () => {
    const { automation, history, run, transport } = played();
    transport.seek(4);
    automation.touch("Drums, Volume", -6, { source: "mouse" });
    run(1);
    expect(automation.hand("drums/volume")).toBe("override");
    transport.play();
    expect(automation.hand("drums/volume")).toBe("writing");
    run(1.007);
    automation.release("Drums, Volume");
    expect(volumeOf(automation)).toEqual([
      [4, 0],
      [4, -6],
      [6.014, -6],
      [6.014, 0],
    ]);
    expect(automation.hand("drums/volume")).toBe("line");
    history.undo();
    expect(volumeOf(automation)).toEqual([]);
  });

  it("held through a count-in, writes from where it ends", () => {
    const { automation, run, transport } = played();
    transport.countIn(1);
    automation.touch("Drums, Volume", -6, { source: "keyboard" });
    transport.play({}, { countIn: true });
    run(1.9);
    expect(automation.hand("drums/volume")).toBe("override");
    run(0.6);
    automation.release("Drums, Volume");
    expect(volumeOf(automation)).toEqual([
      [0, 0],
      [0, -6],
      [1, -6],
      [1, 0],
    ]);
  });

  it("held as a recording starts over what plays, is written from there, and again by the next", () => {
    const { automation, history, writing } = recorded();
    jest.useFakeTimers();
    writing.on = false;
    writing.at = 2;
    automation.touch("Drums, Volume", -6, { source: "mouse" });
    writing.on = true;
    jest.advanceTimersByTime(20);
    writing.at = 4;
    jest.advanceTimersByTime(20);
    writing.on = false;
    jest.advanceTimersByTime(20);
    expect(automation.hand("drums/volume")).toBe("override");
    writing.at = 8;
    writing.on = true;
    jest.advanceTimersByTime(20);
    writing.at = 10;
    automation.release();
    expect(placesOf(automation, "drums/volume")).toEqual([
      [2, 0],
      [2, -6],
      [4, -6],
      [4, 0],
      [8, 0],
      [8, -6],
      [10, -6],
      [10, 0],
    ]);
    history.undo();
    expect(placesOf(automation, "drums/volume")).toHaveLength(4);
  });

  it("let go, put back or set by no hand before the recording starts, is not written", () => {
    const { automation, run, tracks, transport } = played();
    automation.touch("Drums, Volume", -6, { source: "mouse" });
    automation.release("Drums, Volume");
    automation.touch("Keys, Cutoff", 1000, { source: "mouse" });
    automation.reenable("Keys, Cutoff");
    automation.touch("Drums, Pan", 0.5, AGENT);
    transport.play();
    run(1);
    expect(volumeOf(automation)).toEqual([]);
    expect(automation.hand("drums/volume")).toBe("override");
    expect(automation.hand("keys/cutoff")).toBe("line");
    expect(automation.hand("drums/pan")).toBe("override");
    transport.stop();
    // A fader moved a moment before: nothing says its hand stays.
    tracks.setValue("keys", "cutoff", 1000, { source: "mouse" });
    transport.play();
    run(1);
    expect(automation.hand("keys/cutoff")).toBe("override");
    expect(jest.getTimerCount()).toBeLessThanOrEqual(1);
  });

  it("a fader just moved, the transport moved, is let go where that had come, and writes nothing where it goes", () => {
    const { automation, run, tracks, transport } = played();
    transport.play();
    run(1);
    tracks.setValue("drums", "volume", -6, { source: "mouse" });
    run(0.1);
    expect(automation.hand("drums/volume")).toBe("writing");
    transport.seek(24);
    run(1);
    expect(volumeOf(automation)).toEqual([
      [2, 0],
      [2, -6],
      [2.2, -6],
      [2.2, 0],
    ]);
    expect(automation.hand("drums/volume")).toBe("line");
  });

  it("the transport stopped, writes up to where it stopped, wherever that leaves it", () => {
    const { automation, run, transport } = played();
    transport.seek(8);
    transport.play();
    automation.touch("Drums, Volume", -6);
    run(0.507);
    transport.stop();
    expect(transport.beat()).toBe(8);
    expect(automation.hand("drums/volume")).toBe("override");
    transport.play();
    run(0.5);
    automation.release();
    expect(volumeOf(automation)).toEqual([
      [8, 0],
      [8, -6],
      [9.014, -6],
      [9.014, 0],
    ]);
  });

  it("writes nothing for a touch let go where it began", () => {
    const { automation, history, writing } = recorded();
    writing.at = 4;
    automation.touch("Drums, Volume", -12);
    expect(placesOf(automation, "drums/volume")).toEqual([]);
    automation.release();
    expect(placesOf(automation, "drums/volume")).toEqual([]);
    expect(history.canUndo()).toBe(false);
  });

  it("thins a slow drag of a stepped control by a step of its own: the steps it made one at a time, unevenly, taken out", () => {
    // Pan goes by one of its hundred: a hand going up a step at a time, now quicker, now slower.
    const drag = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((value, index) => ({
      at: index * 0.25 + (index % 2 === 0 ? 0 : 0.2),
      value,
    }));
    expect(heldTolerance(PAN)).toBeCloseTo(0.01);
    expect(heldTolerance(CUTOFF)).toBe(0.005);
    expect(thinned(drag, PAN).length).toBeGreaterThan(2);
    expect(thinned(drag, PAN, heldTolerance(PAN))).toEqual([
      { at: 0, value: 0 },
      { at: 2, value: 8 },
    ]);
  });

  it("thins a line played by hand: a point its neighbours' straight line holds is taken out, its ends kept", () => {
    expect(
      thinned(
        [
          { at: 0, value: -70 },
          { at: 1, value: -32 },
          { at: 2, value: 6 },
          { at: 3, value: 6 },
          { at: 4, value: 0 },
        ],
        VOLUME
      )
    ).toEqual([
      { at: 0, value: -70 },
      { at: 2, value: 6 },
      { at: 3, value: 6 },
      { at: 4, value: 0 },
    ]);
  });
});

describe("the points following the clips", () => {
  const DRAG = { reason: "drag", source: "mouse" } as const;
  /** Moves a clip, as a drag does. */
  const moveClip = (
    made: ReturnType<typeof song>,
    fields: { lane?: string; start?: number },
    origin: { reason: string; source: string } = DRAG
  ) => made.sequence.edit([{ fields, id: "chords", type: "set" }], origin);

  it("takes the points of a clip's track over its length where it goes, the line kept at the place it left, one step with the move", () => {
    const made = song({ follows: true });
    const { automation, history } = made;
    moveClip(made, { start: 0 });
    // Where it left, the line goes from its value at one edge to the other's.
    expect(placesOf(automation)).toEqual([
      [0, 200],
      [8, 20_000],
      [16, 20_000],
      [16, 200],
      [32, 20_000],
    ]);
    history.undo();
    expect(placesOf(automation)).toEqual([
      [16, 200],
      [24, 20_000],
    ]);
    expect(
      made.sequence.get().find((clip) => clip.id === "chords")?.start
    ).toBe(16);
    history.redo();
    expect(placesOf(automation)[1]).toEqual([8, 20_000]);
  });

  it("carries nothing before `follow`, nor once what it gave stops it", () => {
    const unheard = song();
    moveClip(unheard, { start: 0 });
    expect(placesOf(unheard.automation)).toEqual([
      [16, 200],
      [24, 20_000],
    ]);
    const made = song({ follows: true });
    made.stopFollowing?.();
    moveClip(made, { start: 0 });
    expect(placesOf(made.automation)).toEqual([
      [16, 200],
      [24, 20_000],
    ]);
  });

  it("names the lane of another track a drag carries points onto while it goes on, which the views draw before the drop adds it", () => {
    const made = song({ follows: true });
    const { automation, sequence } = made;
    automation.put("Keys, Volume", 20, -6);
    expect(automation.carriedOnto("drums")).toEqual([]);
    sequence.begin(DRAG);
    moveClip(made, { lane: "drums" });
    expect(automation.carriedOnto("drums").map((lane) => lane.id)).toEqual([
      "drums/volume",
    ]);
    sequence.end();
    // Added at the drop, shown: no longer one a drag would draw for it.
    expect(automation.carriedOnto("drums")).toEqual([]);
  });

  it("goes to the same parameter's lane on another track, shown, and leaves those it has not", () => {
    const made = song({ follows: true });
    const { automation, history, tracks } = made;
    automation.put("Keys, Volume", 20, -6);
    moveClip(made, { lane: "drums" });
    // -6 dB over the clip's length, the drums' own line on either side.
    expect(placesOf(automation, "drums/volume")).toEqual([
      [16, 0],
      [16, -6],
      [32, -6],
      [32, 0],
    ]);
    // The keys' line keeps its value where the clip was: -6 dB still.
    expect(placesOf(automation, "keys/volume")).toEqual([[32, -6]]);
    // The drums have no cutoff: the keys' stays.
    expect(placesOf(automation)).toEqual([
      [16, 200],
      [24, 20_000],
    ]);
    const drums = tracks.get().find((track) => track.id === "drums");
    expect(drums?.automation).toContain("volume");
    expect(drums?.automationShown).toBe(true);
    history.undo();
    expect(placesOf(automation, "drums/volume")).toEqual([]);
    expect(
      tracks.get().find((track) => track.id === "drums")?.automation ?? []
    ).not.toContain("volume");
  });

  it("stays where it is while locked, which is no step of undo, and as an agent asks and reads", () => {
    const made = song({ follows: true });
    const { automation, history } = made;
    expect(automation.agent.read()).toMatchObject({ locked: "off" });
    expect(automation.agent.call("lock", [true], AGENT)).toEqual({
      locked: true,
      ok: true,
    });
    expect(history.canUndo()).toBe(false);
    moveClip(made, { start: 0 });
    expect(placesOf(automation)).toEqual([
      [16, 200],
      [24, 20_000],
    ]);
    expect(automation.agent.read()).toMatchObject({ locked: "on" });
    expect(automation.lock().locked).toBe(false);
    expect(automation.lock("loud").ok).toBe(false);
  });

  it("works out where a drag carries them as it goes, writing nothing until the drop, and nothing once cancelled", () => {
    const made = song({ follows: true });
    const { automation, history, sequence } = made;
    const carriedOf = (lane = "keys/cutoff") =>
      automation
        .carrying(lane)
        ?.map((point) => [point.start, Math.round(point.value ?? 0)]);
    const told: string[] = [];
    const stop = automation.subscribe((change) => told.push(change.reason));
    sequence.begin(DRAG);
    moveClip(made, { start: 4 });
    moveClip(made, { start: 0 });
    // A selection told meanwhile leaves the drag going.
    sequence.select(["chords"], DRAG);
    // Drawn where the clip is now, from where the drag began.
    expect(carriedOf()).toEqual([
      [0, 200],
      [8, 20_000],
      [16, 20_000],
      [16, 200],
      [32, 20_000],
    ]);
    expect(told).toContain("carry");
    expect(automation.agent.read()).toMatchObject({
      carrying: [
        {
          lane: "Keys, Cutoff",
          points: expect.arrayContaining([{ at: "1.1.1", value: "200 Hz" }]),
        },
      ],
    });
    // The points themselves wait for the drop.
    expect(placesOf(automation)).toEqual([
      [16, 200],
      [24, 20_000],
    ]);
    sequence.end();
    expect(automation.carrying("keys/cutoff")).toBeUndefined();
    expect(automation.agent.read()).not.toHaveProperty("carrying");
    expect(placesOf(automation)[0]).toEqual([0, 200]);
    history.undo();
    sequence.begin(DRAG);
    moveClip(made, { start: 0 });
    expect(carriedOf()).toBeDefined();
    sequence.cancel();
    expect(automation.carrying("keys/cutoff")).toBeUndefined();
    expect(placesOf(automation)).toEqual([
      [16, 200],
      [24, 20_000],
    ]);
    // Locked, a drag carries nothing.
    automation.lock(true);
    sequence.begin(DRAG);
    moveClip(made, { start: 0 });
    expect(automation.carrying("keys/cutoff")).toBeUndefined();
    sequence.end();
    stop();
  });

  it("is left by what is not a move: an undo, a time command, a clip trimmed", () => {
    const made = song({ follows: true });
    const { automation } = made;
    moveClip(made, { start: 0 }, { reason: "insert", source: "keyboard" });
    made.sequence.edit(
      [{ fields: { length: 8 }, id: "chords", type: "set" }],
      DRAG
    );
    expect(placesOf(automation)).toEqual([
      [16, 200],
      [24, 20_000],
    ]);
  });

  it("knows a move: the same clip elsewhere, as long and from the same place in its source", () => {
    const clip = { id: "a", lane: "keys", length: 4, offset: 0, start: 8 };
    expect(movedClips([clip], [{ ...clip, start: 12 }])).toHaveLength(1);
    expect(movedClips([clip], [{ ...clip, lane: "drums" }])).toHaveLength(1);
    // Trimmed at its start or its end.
    expect(
      movedClips([clip], [{ ...clip, length: 2, offset: 2, start: 10 }])
    ).toEqual([]);
    expect(movedClips([clip], [{ ...clip, length: 2 }])).toEqual([]);
    expect(movedClips([clip], [clip])).toEqual([]);
  });
});
