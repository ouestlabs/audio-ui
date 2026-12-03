import { describe, expect, it } from "bun:test";
import { createLayout } from ".";

const layout = () =>
  createLayout({
    defaultHeight: 64,
    maxHeight: 240,
    minHeight: 48,
    step: 8,
    tracks: ["drums", "bass"],
  });

describe("the layout", () => {
  it("gives a track its default height until it is resized", () => {
    expect(layout().heightOf("bass")).toBe(64);
  });

  it("keeps a height within the limits and on the step", () => {
    const l = layout();
    expect(l.resize("bass", 1000)).toMatchObject({ height: 240, ok: true });
    expect(l.resize("bass", 1)).toMatchObject({ height: 48 });
    expect(l.resize("bass", 101)).toMatchObject({ height: 104 });
    expect(l.heightOf("bass")).toBe(104);
  });

  it('gives the default back with undefined or "default"', () => {
    const l = layout();
    l.resize("bass", 120);
    l.resize("bass", undefined);
    expect(l.heightOf("bass")).toBe(64);
    expect(l.get()).toStrictEqual({});
  });

  it("refuses a track it does not have, and a height that is not a number", () => {
    const l = layout();
    const a = l.resize("lead", 80);
    expect(a.ok).toBe(false);
    expect((a as { error: string }).error).toContain("drums, bass");
    expect(l.resize("bass", "tall").ok).toBe(false);
    expect(l.resize("bass", Number.NaN).ok).toBe(false);
  });

  it("tells nothing when nothing changed", () => {
    const l = layout();
    const told: string[] = [];
    l.subscribe((c) => told.push(c.type));
    l.resize("bass", 64);
    l.resize("bass", undefined);
    expect(told).toStrictEqual([]);
  });

  it("tells who changed it, a change then a commit", () => {
    const l = layout();
    const told: string[] = [];
    l.subscribe((c) => told.push(`${c.type} ${c.reason} ${c.source}`));
    l.resize("bass", 96, { source: "agent" });
    expect(told).toStrictEqual(["change resize agent", "commit resize agent"]);
  });

  it("is put back by a history, dropping what is not a track", () => {
    const l = layout();
    l.set({ bass: 96, lead: 80, drums: "x" });
    expect(l.get()).toStrictEqual({ bass: 96 });
  });

  it("is called by an agent through resize", () => {
    const l = layout();
    const origin = { reason: "call", source: "agent" as const };
    expect(l.agent.call("resize", ["drums", 200], origin).ok).toBe(true);
    expect(l.agent.read().heights).toStrictEqual({ bass: 64, drums: 200 });
  });

  it("commits a gesture once, from where it began, however many changes it made", () => {
    const l = layout();
    const told: string[] = [];
    l.subscribe((c) =>
      told.push(
        c.type === "change" ? `change ${c.gesture}` : `commit ${c.source}`
      )
    );
    l.begin({ source: "mouse" });
    l.resize("bass", 72, { source: "mouse" });
    l.resize("bass", 80, { source: "mouse" });
    expect(told).toStrictEqual(["change true", "change true"]);
    l.end();
    expect(told.at(-1)).toBe("commit mouse");
    expect(told.filter((each) => each.startsWith("commit"))).toHaveLength(1);
  });

  it("commits nothing for a gesture that ends where it began", () => {
    const l = layout();
    const told: string[] = [];
    l.subscribe((c) => told.push(c.type));
    l.begin();
    l.resize("bass", 80);
    l.resize("bass", undefined);
    l.end();
    expect(told.includes("commit")).toBe(false);
  });
});
