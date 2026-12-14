import { describe, expect, it } from "bun:test";
import { createDeviceChains } from "../chain";
import { createModelHistory } from "../history";
import { createSequence } from "../sequence";
import { createTracks, lanesFor, MAIN_TRACK, type Track } from ".";

const UTILITY = {
  defaults: () => ({ gainDb: 0 }),
  instrument: false,
  name: "Utility",
  parameters: [
    { default: 0, id: "gainDb", label: "Gain", max: 35, min: -35, unit: "dB" },
  ],
  sanitize: (state: Readonly<Record<string, unknown>>) =>
    ({ gainDb: 0, ...state }) as Record<string, number>,
};

/** Two tracks and a return, their devices described, each change one step. */
function song(initial: Track[] = []) {
  const list: Track[] = [
    { id: "drums", name: "Drums" },
    { id: "bass", name: "Bass" },
    { id: "verb", kind: "return", name: "A Reverb" },
    ...initial,
  ];
  const sequence = createSequence(
    {
      id: "s",
      kind: "clips",
      label: "S",
      lanes: lanesFor(list),
      length: 16,
      step: 1,
    },
    {}
  );
  const history = createModelHistory();
  const tracks = createTracks({
    batch: history.batch,
    describe: () => UTILITY,
    initial: list,
    sequence,
  });
  history.track(tracks);
  const chains = createDeviceChains({ describe: () => UTILITY, tracks });
  return { chains, history, sequence, tracks };
}

describe("the main track (MIX-009)", () => {
  it("is made with its first device, after every track, with no lane", () => {
    const { chains, history, sequence, tracks } = song();
    expect(tracks.trackOf(MAIN_TRACK)).toMatchObject({ kind: "main" });
    expect(tracks.get().some((track) => track.kind === "main")).toBe(false);
    expect(chains.add("main", "audioui.utility").ok).toBe(true);
    expect(tracks.get().at(-1)).toMatchObject({ id: MAIN_TRACK, kind: "main" });
    expect(chains.devices("Main")).toHaveLength(1);
    expect(sequence.lanes().map((lane) => lane.id)).toEqual([
      "drums",
      "bass",
      "verb",
    ]);
    // Its parameters are its devices': no level, no send.
    const main = tracks.trackOf(MAIN_TRACK) as Track;
    expect(tracks.parameters(main).map((each) => each.label)).toEqual([
      "Utility Gain",
    ]);
    history.undo();
    expect(chains.devices("main")).toEqual([]);
  });

  it("stays last, whole and heard, whatever is asked of it", () => {
    const { chains, tracks } = song();
    chains.add("main", "audioui.utility");
    tracks.add("Keys", "verb");
    expect(tracks.get().at(-1)?.id).toBe(MAIN_TRACK);
    for (const refused of [
      tracks.remove(MAIN_TRACK),
      tracks.duplicate(MAIN_TRACK),
      tracks.group([MAIN_TRACK, "drums"]),
      tracks.move(MAIN_TRACK, 1),
      tracks.arm(MAIN_TRACK),
    ]) {
      expect(refused.ok).toBe(false);
    }
    tracks.solo("drums");
    expect(tracks.heard(MAIN_TRACK)).toBe(true);
  });

  it("comes back from a list that has it anywhere, last", () => {
    const { tracks } = song([]);
    tracks.set([
      { devices: [], id: MAIN_TRACK, kind: "main", name: "Main" },
      ...tracks.get(),
    ]);
    expect(tracks.get().at(-1)?.id).toBe(MAIN_TRACK);
  });
});
