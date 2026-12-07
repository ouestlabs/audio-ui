import { describe, expect, it } from "bun:test";
import { placesOf } from "@/models/time";
import { createView } from "@/models/view";

/** A song of 64 beats in 4/4: 16 bars. */
function view(selected: [number, number] | null = null) {
  return createView({
    duration: 64,
    places: placesOf({ beatsPerBar: 4, beatUnit: 4 }),
    selection: () => selected,
  });
}

describe("the view", () => {
  it("reads the window shown in bars, as the timeline reports it", () => {
    const v = view();
    expect(v.agent.read()).toMatchObject({ shown: "1.1.1 to 17.1.1" });
    v.report([16, 32]);
    expect(v.agent.read()).toMatchObject({ shown: "5.1.1 to 9.1.1" });
    // A report asks nothing of the timeline: it is the timeline's own.
    expect(v.asked()).toBeUndefined();
  });

  it("asks the timeline for a window, a new one each time", () => {
    const v = view();
    expect(v.show("3.1.1", "5.1.1")).toEqual({
      ok: true,
      shown: "3.1.1 to 5.1.1",
    });
    expect(v.asked()).toEqual([8, 16]);
    const first = v.asked();
    v.show(8, 16);
    expect(v.asked()).not.toBe(first);
  });

  it("reads the window asked for when the timeline rounds its scroll", () => {
    const v = view();
    v.show("3.1.1", "5.1.1");
    v.report([7.9989, 15.9989]);
    expect(v.agent.read()).toMatchObject({ shown: "3.1.1 to 5.1.1" });
    v.report([9, 17]);
    expect(v.shown()).toEqual([9, 17]);
  });

  it("zooms around the middle, scrolls and shows all, inside the song", () => {
    const v = view();
    v.report([16, 32]);
    v.zoomIn();
    expect(v.shown()).toEqual([20, 28]);
    v.zoomOut();
    expect(v.shown()).toEqual([16, 32]);
    v.scrollTo(60);
    expect(v.shown()).toEqual([48, 64]);
    v.showAll();
    expect(v.shown()).toEqual([0, 64]);
  });

  it("shows the selection and goes back", () => {
    const v = view([8, 12]);
    v.report([0, 32]);
    v.zoomToSelection();
    v.zoomToSelection();
    expect(v.shown()).toEqual([8, 12]);
    v.zoomBack();
    expect(v.shown()).toEqual([0, 32]);
    expect(v.zoomBack().ok).toBe(false);
  });

  it("says why it refuses", () => {
    const v = view();
    const refused = v.show("5.1.1", "3.1.1");
    expect(refused.ok ? "" : refused.error).toBe(
      "The end, 3.1.1, must come after the start, 5.1.1."
    );
    const nothing = v.zoomToSelection();
    expect(nothing.ok ? "" : nothing.error).toBe("Nothing is selected.");
  });

  it("is moved by an agent through its actions", () => {
    const v = view();
    const sources: string[] = [];
    v.subscribe((change) => {
      if (change.type === "commit") {
        sources.push(change.source);
      }
    });
    v.agent.call("show", ["2.1.1", "4.1.1"], {
      reason: "call",
      source: "agent",
    });
    expect(v.agent.read()).toMatchObject({ shown: "2.1.1 to 4.1.1" });
    expect(sources).toEqual(["agent"]);
  });

  it("wears a look for the audio clips, an agent's too, and refuses one it has not", () => {
    const v = view();
    const told: string[] = [];
    v.subscribe((change) => told.push(change.type));
    expect(v.look()).toMatchObject({ color: "none", lanes: "split" });
    expect(v.wear({ fill: "rms" })).toMatchObject({ ok: true });
    expect(v.look().fill).toBe("rms");
    expect(told).toEqual(["change", "commit"]);
    // The same look again tells nothing.
    v.wear({ fill: "rms" });
    expect(told).toHaveLength(2);
    expect(v.wear({ weighting: "k" })).toMatchObject({ ok: false });
    expect(v.wear({ fill: "paint" })).toMatchObject({ ok: false });
    expect(v.wear("rms")).toMatchObject({ ok: false });
    expect(
      v.agent.call("look", [{ color: "centroid", map: "magma" }], {
        reason: "agent",
        source: "agent",
      })
    ).toMatchObject({ ok: true });
    expect(v.agent.read().look).toEqual({
      color: "centroid",
      fill: "rms",
      lanes: "split",
      map: "magma",
    });
  });
});
