import { compile } from "tailwindcss";
import sheet from "tailwindcss/index.css" with { type: "text" };
import { bindMeterLane } from "@/registry/lib/models/arrangement/meter-lane";
import { createMeter } from "@/registry/lib/models/meter";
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

/** Eight bars in 4/4 with a bar in `signature` at 5, the ruler's lane drawn at `zoom` px to a quarter note. */
function laneOf(signature: string, length: number, tempo?: number) {
  const meter = createMeter({ length: LENGTH });
  meter.signature(16, signature);
  meter.signature(16 + length, "4/4");
  if (tempo) {
    meter.tempo(16, tempo);
  }
  const lane = document.createElement("div");
  lane.style.cssText = `position: relative; height: 20px; ${UNIT_PROPERTY}: calc(100% / ${LENGTH})`;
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
  /** How much of a label's text is in sight, from 0 to 1. */
  const inSight = (node: HTMLElement) => {
    const text = document.createRange();
    text.selectNodeContents(node);
    const { bottom, left, right, top } = text.getBoundingClientRect();
    const place = node.parentElement as HTMLElement;
    const clip = place.getBoundingClientRect();
    if (getComputedStyle(place).overflowX === "visible") {
      return 1;
    }
    if (top >= clip.bottom || bottom <= clip.top) {
      return 0;
    }
    return (
      (Math.min(right, clip.right) - Math.max(left, clip.left)) / (right - left)
    );
  };
  return { inSight, label, zoomTo };
}

check("a tempo is out of sight until it fits whole, but in use", async () => {
  const { inSight, label, zoomTo } = laneOf("7/8", 3.5, 132);
  const tempo = label("Tempo 132");
  const seen = new Set<number>();
  const zooms = Array.from({ length: 72 }, (_, index) => 4 + index / 2);
  await zooms.reduce(async (done, zoom) => {
    await done;
    await zoomTo(zoom);
    for (const each of [tempo, label("Signature 7/8")]) {
      seen.add(Math.round(inSight(each) * 100) / 100);
    }
  }, Promise.resolve());
  const shares = [...seen].sort().join();
  assert(shares === "0,1", `Shares of a label in sight: ${shares}.`);

  await zoomTo(12);
  assert(inSight(tempo) === 0, "The tempo is in sight where it does not fit.");
  tempo.focus();
  const place = (tempo.parentElement as HTMLElement).getBoundingClientRect();
  assert(
    inSight(tempo) === 1 && tempo.getBoundingClientRect().top === place.top,
    "The tempo focused is not shown whole."
  );
});

check("a short bar's signature takes the room of its number", async () => {
  const { inSight, label, zoomTo } = laneOf("2/4", 2);
  const signature = label("Signature 2/4");
  const indent = () =>
    signature.getBoundingClientRect().left -
    (signature.parentElement as HTMLElement).getBoundingClientRect().left;
  // 28 px: too short for the number.
  await zoomTo(14);
  assert(indent() === 0, `It starts ${indent()} px in, with no number there.`);
  assert(inSight(signature) === 1, "It is not in sight whole.");
  await zoomTo(40);
  assert(indent() > 8, `It starts ${indent()} px in, over the number.`);
  await zoomTo(14);
  assert(indent() === 0, "It keeps the number's room once zoomed out.");
});
