import { describe, expect, it } from "bun:test";
import { levelAt } from "@/components/audio-ui/envelope/core/geometry";
import type { ParameterDescriptor } from "@/lib/engine/device";
import { createAutomation, curveThrough } from "@/models/automation";
import { createModelHistory } from "@/models/history";
import { createMeter } from "@/models/meter";
import { createSelection } from "@/models/selection";
import { createSequence } from "@/models/sequence";
import { createTracks } from "@/models/tracks";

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

/** Two tracks of eight bars: drums, with a reverb switch, and keys, with a cutoff, which sweeps up through the chorus. */
function song() {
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
  const selection = createSelection({ places: meter, sequence });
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
  const automation = createAutomation({
    places: meter,
    sequence: points,
    tracks,
  });
  return { automation, history, points, selection, tracks };
}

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
