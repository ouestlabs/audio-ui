import { describe, expect, it } from "bun:test";
import { createMarkers } from ".";

const song = () =>
  createMarkers({
    initial: [
      { at: 16, name: "Chorus" },
      { at: 0, name: "Intro" },
      { at: 8, name: "Verse" },
    ],
    length: 32,
  });

const names = (markers: ReturnType<typeof song>) =>
  markers.get().map((each) => each.name);

describe("the markers", () => {
  it("hold their places in order, whatever order they were given in", () => {
    expect(names(song())).toStrictEqual(["Intro", "Verse", "Chorus"]);
  });

  it("add a marker at a place in bars, and say where it landed", () => {
    const markers = song();
    const result = markers.add("Bridge", "6.1");
    expect(result).toMatchObject({ ok: true, place: "6.1.1" });
    expect(names(markers)).toStrictEqual([
      "Intro",
      "Verse",
      "Chorus",
      "Bridge",
    ]);
    expect(markers.get().at(-1)?.at).toBe(20);
  });

  it("refuse a marker with no name, and one off the song", () => {
    const markers = song();
    expect(markers.add("  ", "2.1")).toMatchObject({
      error: "A marker needs a name.",
      ok: false,
    });
    const far = markers.add("Coda", "99.1");
    expect(far.ok).toBe(false);
    expect((far as { error: string }).error).toContain("A marker goes from");
    expect(names(markers)).toHaveLength(3);
  });

  it("refuse a place that is not one, saying what a place is", () => {
    const refused = song().add("Odd", "soon");
    expect(refused.ok).toBe(false);
  });

  it("move a marker named by its name, and keep them in order", () => {
    const markers = song();
    expect(markers.move("verse", "7.1")).toMatchObject({ ok: true });
    expect(names(markers)).toStrictEqual(["Intro", "Chorus", "Verse"]);
  });

  it("move a marker named by its id", () => {
    const markers = song();
    const [first] = markers.get();
    markers.move(first?.id, "2.1");
    expect(markers.get().find((each) => each.id === first?.id)?.at).toBe(4);
  });

  it("say which markers a name may mean when it is shared", () => {
    const markers = song();
    markers.add("Verse", "5.1");
    const refused = markers.move("Verse", "3.1");
    expect(refused.ok).toBe(false);
    expect((refused as { error: string }).error).toContain("Say which");
  });

  it("say what there is when a marker is not found", () => {
    const refused = song().remove("Outro");
    expect(refused).toMatchObject({ ok: false });
    expect((refused as { error: string }).error).toContain(
      "Intro, Verse, Chorus"
    );
  });

  it("rename and remove", () => {
    const markers = song();
    markers.rename("Chorus", "Hook");
    expect(names(markers)).toStrictEqual(["Intro", "Verse", "Hook"]);
    markers.remove("Intro");
    expect(names(markers)).toStrictEqual(["Verse", "Hook"]);
  });

  it("find the next marker and the last one before a place", () => {
    const markers = song();
    expect(markers.next(0)?.name).toBe("Verse");
    expect(markers.next(8)?.name).toBe("Chorus");
    expect(markers.next(16)).toBeUndefined();
    expect(markers.previous(16)?.name).toBe("Verse");
    expect(markers.previous(0)).toBeUndefined();
  });

  it("tell their listeners who changed them, a change then a commit", () => {
    const markers = song();
    const told: string[] = [];
    markers.subscribe((change) =>
      told.push(`${change.type} ${change.reason} ${change.source}`)
    );
    markers.add("Bridge", "6.1", { source: "agent" });
    expect(told).toStrictEqual(["change add agent", "commit add agent"]);
  });

  it("give a new list after each change, and the same one between", () => {
    const markers = song();
    const before = markers.get();
    expect(markers.get()).toBe(before);
    markers.remove("Intro");
    expect(markers.get()).not.toBe(before);
  });

  it("are called through the agent face, by their verbs", () => {
    const markers = song();
    const origin = { reason: "call", source: "agent" as const };
    expect(markers.agent.call("add", ["Bridge", "6.1"], origin).ok).toBe(true);
    expect(markers.agent.read().markers).toHaveLength(4);
    expect(markers.agent.actions).toStrictEqual([
      "add",
      "move",
      "rename",
      "remove",
    ]);
  });
});
