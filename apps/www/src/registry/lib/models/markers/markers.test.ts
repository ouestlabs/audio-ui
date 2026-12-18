import { describe, expect, it } from "bun:test";
import { createTransport } from "../transport";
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

  it("move as a drag does in one commit, and go back where it began when it is dropped", () => {
    const markers = song();
    const commits: unknown[] = [];
    markers.subscribe((change) => {
      if (change.type === "commit") {
        commits.push(change.previous);
      }
    });
    const before = markers.get();
    const verse = before[1]?.id;
    expect(markers.begin({ reason: "drag", source: "mouse" })).toBe(true);
    expect(markers.begin()).toBe(false);
    markers.move(verse, 9);
    markers.move(verse, 10);
    expect(commits).toHaveLength(0);
    markers.end();
    expect(commits).toStrictEqual([before]);
    markers.begin();
    markers.move(verse, 12);
    markers.cancel();
    expect(markers.get()[1]?.at).toBe(10);
    expect(commits).toHaveLength(1);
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

describe("Markers, as places to go", () => {
  const withTransport = () => {
    let now = 0;
    const transport = createTransport({ clock: () => now });
    const markers = createMarkers({
      initial: [
        { at: 0, name: "Intro" },
        { at: 8, name: "Verse" },
        { at: 16, name: "Chorus" },
      ],
      length: 32,
      transport,
    });
    return {
      later: (seconds: number) => {
        now += seconds;
      },
      markers,
      transport,
    };
  };

  it("goes to one by its name, to the next and to the previous", () => {
    const { markers, transport } = withTransport();
    expect(markers.goTo("verse")).toMatchObject({
      marker: "Verse",
      position: "3.1.1",
    });
    markers.goNext();
    expect(transport.beat()).toBe(16);
    markers.goPrevious();
    expect(transport.beat()).toBe(8);
  });

  it("stays where it is past the last and before the first, saying so", () => {
    const { markers, transport } = withTransport();
    expect(markers.goPrevious()).toMatchObject({
      error: "No marker comes before 1.1.1.",
      ok: false,
    });
    markers.goTo("Chorus");
    expect(markers.goNext()).toMatchObject({
      error: "No marker comes after 5.1.1.",
      ok: false,
    });
    expect(transport.beat()).toBe(16);
  });

  it("passes over a marker just passed while it plays", () => {
    const { later, markers, transport } = withTransport();
    markers.goTo("Chorus");
    transport.play();
    later(0.25);
    markers.goPrevious();
    expect(transport.beat()).toBe(8);
    later(2);
    markers.goPrevious();
    expect(transport.beat()).toBe(8);
  });

  it("are the agent's actions only with a transport to move", () => {
    const { markers, transport } = withTransport();
    const origin = { reason: "call", source: "agent" as const };
    expect(markers.agent.actions).toContain("goTo");
    markers.agent.call("goTo", ["Chorus"], origin);
    markers.agent.call("previous", [], origin);
    expect(transport.beat()).toBe(8);
    markers.agent.call("next", [], origin);
    expect(transport.beat()).toBe(16);
    const alone = createMarkers({ length: 4 });
    expect(alone.agent.actions).not.toContain("goTo");
  });
});
