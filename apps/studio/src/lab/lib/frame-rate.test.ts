import { describe, expect, it } from "bun:test";
import {
  createFrameRate,
  type FrameClock,
  healthOf,
} from "@/lab/lib/frame-rate";

/** Animation frames a test draws, one `draw(now)` at a time. */
function testFrames() {
  const waiting = new Map<number, (now: number) => void>();
  let next = 1;
  const clock: FrameClock = {
    cancel: (id) => {
      waiting.delete(id);
    },
    request: (callback) => {
      waiting.set(next, callback);
      next += 1;
      return next - 1;
    },
  };
  const draw = (now: number) => {
    const callbacks = [...waiting.values()];
    waiting.clear();
    for (const callback of callbacks) {
      callback(now);
    }
  };
  return { clock, draw, waiting: () => waiting.size };
}

/** A frame rate that someone follows, drawn by the test, and the readings it told. */
function followed() {
  const frames = testFrames();
  const rate = createFrameRate(frames.clock);
  const told: ReturnType<typeof rate.getSnapshot>[] = [];
  const stop = rate.subscribe(() => told.push(rate.getSnapshot()));
  /** Draws a frame every `ms` from `from` until `to`, and says where it ended. */
  const every = (ms: number, from: number, to: number) => {
    let now = from;
    while (now <= to) {
      frames.draw(now);
      now += ms;
    }
    return now - ms;
  };
  return { frames, rate, stop, told, every };
}

const SIXTIETH = 1000 / 60;

describe("the page's frame rate", () => {
  it("reads 60 frames a second off a 60 Hz screen, none dropped", () => {
    const { every, told } = followed();
    every(SIXTIETH, 0, 1100);
    expect(told[0]).toStrictEqual({
      droppedFrames: 0,
      fps: 60,
      screenHz: 60,
      slowestFrameMs: 17,
    });
    expect(told[1]).toStrictEqual(told[0]);
  });

  it("reads a 120 Hz screen as one", () => {
    const { every, told } = followed();
    every(1000 / 120, 0, 600);
    expect(told[0]).toMatchObject({ fps: 120, screenHz: 120 });
  });

  it("counts a long frame as the frames it dropped", () => {
    const { every, frames, told } = followed();
    const end = every(SIXTIETH, 0, 200);
    frames.draw(end + 100);
    every(SIXTIETH, end + 100 + SIXTIETH, 700);
    expect(told[0]).toMatchObject({
      droppedFrames: 5,
      screenHz: 60,
      slowestFrameMs: 100,
    });
    expect(told[0]?.fps).toBeLessThan(55);
    expect(healthOf(told[0] as NonNullable<(typeof told)[0]>)).toBe("fair");
  });

  it("keeps the screen's rate through a stray short frame, and counts no frame dropped for it", () => {
    const { every, frames, told } = followed();
    const end = every(SIXTIETH, 0, 200);
    frames.draw(end + 5);
    every(SIXTIETH, end + 5 + SIXTIETH, 1100);
    expect(told.map((reading) => reading?.screenHz)).toStrictEqual([60, 60]);
    expect(told.map((reading) => reading?.droppedFrames)).toStrictEqual([0, 0]);
  });

  it("counts nothing while the page is hidden", () => {
    const { every, frames, told } = followed();
    const end = every(SIXTIETH, 0, 300);
    document.dispatchEvent(new Event("visibilitychange"));
    frames.draw(end + 5000);
    every(SIXTIETH, end + 5000 + SIXTIETH, end + 5700);
    expect(told.map((reading) => reading?.slowestFrameMs)).toStrictEqual([17]);
    expect(told[0]?.droppedFrames).toBe(0);
  });

  it("asks for no frame until someone follows it, and none once the last one leaves", () => {
    const frames = testFrames();
    const rate = createFrameRate(frames.clock);
    expect(frames.waiting()).toBe(0);
    const first = rate.subscribe(() => undefined);
    const second = rate.subscribe(() => undefined);
    expect(frames.waiting()).toBe(1);
    first();
    expect(frames.waiting()).toBe(1);
    second();
    expect(frames.waiting()).toBe(0);
    expect(rate.getSnapshot()).toBeNull();
  });
});

describe("how a frame rate looks", () => {
  const rate = (fps: number) => ({
    droppedFrames: 0,
    fps,
    screenHz: 60,
    slowestFrameMs: 17,
  });

  it("is smooth with nine frames in ten, a stutter under half", () => {
    expect(healthOf(rate(60))).toBe("good");
    expect(healthOf(rate(54))).toBe("good");
    expect(healthOf(rate(40))).toBe("fair");
    expect(healthOf(rate(29))).toBe("poor");
  });
});
