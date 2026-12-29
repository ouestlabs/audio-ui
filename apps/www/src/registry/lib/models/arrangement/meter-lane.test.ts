import { afterEach, describe, expect, it } from "bun:test";
import { createMeter } from "../meter";
import { createTransport } from "../transport";
import { bindMeterLane } from "./meter-lane";

/** Eight bars of 4/4 at 120, a change to 100 at the third bar, on a ruler 320 px wide. */
function ruler() {
  const meter = createMeter({ length: 32, tempi: [{ at: 8, bpm: 100 }] });
  const transport = createTransport({ meter });
  const held = document.createElement("div");
  const lane = document.createElement("div");
  lane.getBoundingClientRect = () => new DOMRect(0, 0, 320, 20);
  held.appendChild(lane);
  document.body.appendChild(held);
  const stop = bindMeterLane(lane, { meter, transport }, { step: () => 1 });
  /** A change's element, by the start of what it says. */
  const change = (said: string) =>
    [
      ...lane.querySelectorAll<HTMLElement>(
        '[data-slot="timeline-meter-change"]'
      ),
    ].find((node) => node.getAttribute("aria-label")?.startsWith(said));
  const field = () => lane.querySelector("input");
  return { change, field, held, lane, meter, stop };
}

const key = (target: EventTarget, name: string) =>
  target.dispatchEvent(
    new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: name })
  );

describe("the meter's changes, named on the ruler", () => {
  const stops: (() => void)[] = [];
  afterEach(() => {
    for (const stop of stops.splice(0)) {
      stop();
    }
    document.body.replaceChildren();
  });
  const made = () => {
    const each = ruler();
    stops.push(each.stop);
    return each;
  };

  it("opens a change's field with Enter, and sets what was typed", () => {
    const { change, field, meter } = made();
    const tempo = change("Tempo 100") as HTMLElement;
    key(tempo, "Enter");
    const typed = field() as HTMLInputElement;
    expect(typed.value).toBe("100");
    expect(document.activeElement).toBe(typed);

    typed.value = "90";
    key(typed, "Enter");
    expect(meter.get().tempi.map((each) => each.bpm)).toStrictEqual([90]);
    expect(field()).toBeNull();
    expect(tempo.textContent).toBe("90");
    expect(document.activeElement).toBe(tempo);
  });

  it("opens a field for a new change where the ruler is double-clicked, and Escape leaves the meter as it was", async () => {
    const { field, held, lane, meter } = made();
    const places = lane.children.length;
    held.dispatchEvent(
      new MouseEvent("dblclick", { bubbles: true, clientX: 160 })
    );
    // The field opens once its place is in the lane.
    await Promise.resolve();
    const typed = field() as HTMLInputElement;
    expect(typed.value).toBe("100");
    expect(document.activeElement).toBe(typed);
    expect(lane.children.length).toBe(places + 1);

    key(typed, "Escape");
    expect(field()).toBeNull();
    expect(lane.children.length).toBe(places);
    expect(meter.get().tempi.map((each) => each.at)).toStrictEqual([8]);
  });

  it("keeps each change to the stretch before the next one", () => {
    const { lane, meter } = made();
    meter.signature("4.1.1", "3/4");
    const lengths = [...lane.children].map((place) => {
      const { style } = place as HTMLElement;
      return [style.getPropertyValue("--timeline-length"), style.maxWidth];
    });
    const cut = "calc(var(--timeline-unit) * var(--timeline-length))";
    // The start's own, the tempo at 8, the signature at 12: the last has the rest of the lane.
    expect(lengths).toStrictEqual([
      ["8", cut],
      ["4", cut],
      ["0", "calc(100% - var(--timeline-unit) * var(--timeline-offset))"],
    ]);
  });

  it("gives a change the room of its bar's number where the ruler leaves that out", () => {
    const { change, meter } = made();
    const room = (said: string) =>
      change(said)?.parentElement?.style.paddingInlineStart;
    // At 10 px to a quarter note, a bar of 4/4 has room for its number and one of 2/4 does not.
    meter.signature("4.1.1", "2/4");
    meter.signature("5.1.1", "4/4");
    expect(room("Signature 2/4")).toBe("");
    expect(room("Signature 4/4, 5")).toBe("calc(0.5rem + 1ch)");
    meter.remove("signature", 14);
    expect(room("Signature 2/4")).toBe("calc(0.5rem + 1ch)");
    // Bars are numbered two by two at this zoom: bar 3 is, bar 2 is not.
    expect(room("Tempo 100")).toBe("calc(0.5rem + 1ch)");
    meter.tempo(4, 132);
    expect(room("Tempo 132")).toBe("");
  });

  it("lets a field go for another without taking back the one opened since", () => {
    const { change, field, meter } = made();
    key(change("Tempo 100") as HTMLElement, "Enter");
    const signature = change("Signature 4/4") as HTMLElement;
    // Asked for at once, with no press that would close the first field before.
    signature.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    const typed = field() as HTMLInputElement;
    expect(typed.value).toBe("4/4");
    expect(typed.parentElement).toBe(signature);
    expect(document.activeElement).toBe(typed);
    expect(change("Tempo 100")?.textContent).toBe("100");

    typed.value = "3/4";
    key(typed, "Enter");
    expect(meter.get().signatures[0]?.beatsPerBar).toBe(3);
    expect(field()).toBeNull();
  });
});
