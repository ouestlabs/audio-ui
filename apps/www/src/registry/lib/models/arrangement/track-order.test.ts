import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { createMeter } from "../meter";
import { createSequence } from "../sequence";
import { createTracks } from "../tracks";
import { bindTrackOrder } from "./track-order";

/** Three tracks drawn as a view draws them: a row each, its header, then its lane. */
function arrangement() {
  const meter = createMeter({ length: 8 });
  const sequence = createSequence(
    {
      id: "song",
      kind: "clips",
      label: "Song",
      lanes: [
        { id: "drums", label: "Drums" },
        { id: "bass", label: "Bass" },
        { id: "keys", label: "Keys" },
      ],
      length: 8,
      step: 1,
    },
    { items: [], places: meter }
  );
  const tracks = createTracks({ sequence });
  const root = document.createElement("div");
  const rows = document.createElement("div");
  root.appendChild(rows);
  document.body.appendChild(root);
  const rowOf = new Map<string, HTMLElement>();
  for (const { id } of tracks.get()) {
    const row = document.createElement("div");
    const lane = document.createElement("div");
    lane.setAttribute("data-track", id);
    row.replaceChildren(document.createElement("div"), lane);
    rows.appendChild(row);
    rowOf.set(id, row);
  }
  const dropped: string[] = [];
  const order = bindTrackOrder(root, tracks, (track) => dropped.push(track));
  return {
    /** Draws the rows in the tracks' order, as a view does once they change. */
    draw: () =>
      rows.replaceChildren(
        ...tracks.get().map(({ id }) => rowOf.get(id) as HTMLElement)
      ),
    dropped,
    order,
    /** Each row's place as it is drawn, by track: none when the page's own. */
    places: () =>
      Object.fromEntries([...rowOf].map(([id, row]) => [id, row.style.order])),
    rowOf,
    tracks,
  };
}

const pointer = (type: string, y: number) =>
  new PointerEvent(type, {
    bubbles: true,
    button: 0,
    buttons: type === "pointerup" ? 0 : 1,
    cancelable: true,
    clientX: 0,
    clientY: y,
    isPrimary: true,
    pointerId: 1,
    pointerType: "mouse",
  });
const frame = () =>
  new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
const ids = (tracks: { get: () => readonly { id: string }[] }) =>
  tracks.get().map((track) => track.id);

describe("the tracks' order, dragged by a header", () => {
  const { matchMedia } = window;
  const stops: (() => void)[] = [];
  beforeEach(() => {
    // Still, as with reduced motion: no slide to wait for.
    window.matchMedia = ((query: string) => ({
      ...matchMedia.call(window, query),
      matches: query.includes("reduce"),
    })) as typeof window.matchMedia;
  });
  afterEach(() => {
    for (const stop of stops.splice(0)) {
      stop();
    }
    window.matchMedia = matchMedia;
    document.body.replaceChildren();
  });

  /** Presses the drums' header and drags it down past the others. */
  const held = async () => {
    const made = arrangement();
    stops.push(made.order.stop);
    made.order.press(pointer("pointerdown", 0), "drums");
    document.dispatchEvent(pointer("pointermove", 100));
    await frame();
    return made;
  };

  it("draws the rows in the order a drop would give while held, then in the order dropped until a view draws it", async () => {
    const { draw, dropped, places, rowOf, tracks } = await held();
    expect(places()).toStrictEqual({ bass: "1", drums: "3", keys: "2" });
    expect(rowOf.get("drums")?.hasAttribute("data-moving")).toBe(true);
    expect(document.documentElement.style.cursor).toBe("grabbing");

    document.dispatchEvent(pointer("pointerup", 100));
    expect(ids(tracks)).toStrictEqual(["bass", "keys", "drums"]);
    expect(dropped).toStrictEqual(["drums"]);
    // Dropped: the page still has its old order, so the rows keep the one dropped.
    expect(places()).toStrictEqual({ bass: "1", drums: "3", keys: "2" });
    expect(rowOf.get("drums")?.hasAttribute("data-moving")).toBe(false);
    expect(document.documentElement.style.cursor).toBe("");

    draw();
    await frame();
    expect(places()).toStrictEqual({ bass: "", drums: "", keys: "" });
  });

  it("puts the rows back with Escape, the tracks as they were", async () => {
    const { dropped, places, rowOf, tracks } = await held();
    document.dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        key: "Escape",
      })
    );
    expect(ids(tracks)).toStrictEqual(["drums", "bass", "keys"]);
    expect(dropped).toStrictEqual([]);
    expect(places()).toStrictEqual({ bass: "", drums: "", keys: "" });
    expect(rowOf.get("drums")?.hasAttribute("data-moving")).toBe(false);
    expect(document.documentElement.style.cursor).toBe("");
  });
});
