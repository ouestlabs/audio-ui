import { compile } from "tailwindcss";
import sheet from "tailwindcss/index.css" with { type: "text" };
import { bindMeterLane } from "@/registry/lib/models/arrangement/meter-lane";
import { createMeter, type Meter } from "@/registry/lib/models/meter";
import { createTransport } from "@/registry/lib/models/transport";
import { UNIT_PROPERTY } from "@/registry/primitives/timeline/layout";
import { assert, check } from "./harness.ts";

const LENGTH = 32;
const { build } = await compile(sheet as unknown as string);
const style = document.head.appendChild(document.createElement("style"));

const settled = () =>
  new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  );

/** The arrangement page's zoom as it opens, in px to a quarter note. */
const DEFAULT_ZOOM = 13.81;

/** Eight bars, the changes `put` in them, on a ruler's lane drawn at the zoom asked. */
function laneOf(put: (meter: Meter) => void) {
  const meter = createMeter({ length: LENGTH });
  put(meter);
  const lane = document.createElement("div");
  lane.style.cssText = `position: relative; height: 20px; overflow-x: clip; ${UNIT_PROPERTY}: calc(100% / ${LENGTH})`;
  document.body.replaceChildren(lane);
  bindMeterLane(
    lane,
    { meter, transport: createTransport({ meter }) },
    { step: () => 1 }
  );
  style.textContent = build(
    [...lane.querySelectorAll("*")].flatMap((el) => [...el.classList])
  );
  const label = (said: string) =>
    lane.querySelector(`[aria-label^="${said}"]`) as HTMLElement;
  const zoomTo = async (zoom: number) => {
    lane.style.width = `${zoom * LENGTH}px`;
    await settled();
  };
  /** How much of a label's text is in sight, from 0 to 1: its place cuts it, but in use, and the lane always. */
  const inSight = (node: HTMLElement) => {
    const text = document.createRange();
    text.selectNodeContents(node);
    const { bottom, left, right, top } = text.getBoundingClientRect();
    const place = node.parentElement as HTMLElement;
    const cuts: HTMLElement[] = [lane];
    if (getComputedStyle(place).overflowX !== "visible") {
      cuts.push(place);
    }
    const boxes = cuts.map((each) => each.getBoundingClientRect());
    const across =
      Math.min(right, ...boxes.map((box) => box.right)) -
      Math.max(left, ...boxes.map((box) => box.left));
    const down =
      Math.min(bottom, ...boxes.map((box) => box.bottom)) -
      Math.max(top, ...boxes.map((box) => box.top));
    const share =
      (Math.max(0, across) * Math.max(0, down)) /
      ((right - left) * (bottom - top));
    return Math.round(100 * share) / 100;
  };
  return { inSight, label, zoomTo };
}

/** What is seen of a label from far out to close up: each share of its text once, in the order it comes. */
async function sharesOf(
  { inSight, label, zoomTo }: ReturnType<typeof laneOf>,
  said: string
) {
  const seen = new Set<number>();
  const zooms = Array.from({ length: 92 }, (_, index) => 4 + index / 2);
  await zooms.reduce(async (done, zoom) => {
    await done;
    await zoomTo(zoom);
    seen.add(inSight(label(said)));
  }, Promise.resolve());
  return [...seen].join();
}

/** A bar of `signature` at 5, `length` quarter notes long, then 4/4 again. */
const barOf = (signature: string, length: number) => (meter: Meter) => {
  meter.signature(16, signature);
  meter.signature(16 + length, "4/4");
};

check("a label is out of sight until it fits whole", async () => {
  const lane = laneOf((meter) => {
    barOf("7/8", 3.5)(meter);
    meter.tempo(16, 132);
    // The last one, against the end of the ruler.
    meter.tempo(31, 145);
  });
  const signature = await sharesOf(lane, "Signature 7/8");
  assert(signature === "0,1", `Shares of 7/8 in sight: ${signature}.`);
  const tempo = await sharesOf(lane, "Tempo 132");
  assert(tempo === "0,1", `Shares of 132 in sight: ${tempo}.`);
  const last = await sharesOf(lane, "Tempo 145");
  assert(last === "0,1", `Shares of the last tempo in sight: ${last}.`);
});

check("a label out of sight shows whole in use", async () => {
  const { inSight, label, zoomTo } = laneOf((meter) => {
    barOf("7/8", 3.5)(meter);
    meter.tempo(16, 132);
  });
  const tempo = label("Tempo 132");
  await zoomTo(DEFAULT_ZOOM);
  assert(inSight(tempo) === 0, "The tempo is in sight where it does not fit.");
  tempo.focus();
  assert(inSight(tempo) === 1, `In use, ${inSight(tempo)} of it is in sight.`);
});

for (const [signature, length] of [
  ["2/4", 2],
  ["3/8", 1.5],
] as const) {
  check(`a single bar of ${signature} takes its number's room`, async () => {
    const { inSight, label, zoomTo } = laneOf(barOf(signature, length));
    const node = label(`Signature ${signature}`);
    const indent = () =>
      node.getBoundingClientRect().left -
      (node.parentElement as HTMLElement).getBoundingClientRect().left;
    await zoomTo(DEFAULT_ZOOM);
    assert(
      indent() === 0,
      `It starts ${indent()} px in, with no number there.`
    );
    assert(inSight(node) === 1, `${inSight(node)} of it is in sight.`);
    await zoomTo(60);
    assert(indent() > 8, `It starts ${indent()} px in, over the number.`);
    await zoomTo(DEFAULT_ZOOM);
    assert(indent() === 0, "It keeps the number's room once zoomed out.");
  });
}
