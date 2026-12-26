import { describe, expect, it, jest } from "bun:test";
import { createModelAgent } from "../agent";
import { createMeter } from "../meter";
import type { ModelChange } from "../model";
import {
  createTransport,
  playerOfTransport,
  runAtEnd,
  runBounded,
  runOnCounted,
  runOnPlay,
  type TransportRun,
} from ".";

/** A transport on a clock the test moves: at 120 BPM a beat is half a second. */
function transport(options: { tempoOnCommit?: boolean } = {}) {
  let now = 0;
  const made = createTransport({ clock: () => now, ...options });
  return {
    later: (seconds: number) => {
      now += seconds;
    },
    transport: made,
  };
}

describe("Transport, its position", () => {
  it("runs while playing, and holds where it stopped", () => {
    const { later, transport: t } = transport();
    t.play();
    later(2);
    expect(t.beat()).toBe(4);
    expect(t.nameOf(t.beat())).toBe("2.1.1");
    t.stop();
    later(5);
    expect(t.beat()).toBe(4);
  });

  it("TRN-001 and TRN-002: returning, a stop goes back to the start marker, and resume plays on from where it stopped", () => {
    let now = 0;
    const t = createTransport({ clock: () => now, returns: true });
    t.seek(2);
    t.play();
    now += 1;
    t.stop();
    expect(t.beat()).toBe(2);
    t.play();
    now += 1;
    // The marker moved while it plays: the stop goes back there.
    t.mark(8);
    expect(t.beat()).toBe(4);
    t.stop();
    expect(t.beat()).toBe(8);
    t.play({}, { resume: true });
    expect(t.beat()).toBe(4);
    t.stop();
    // Moved while stopped, the position is the marker.
    t.mark(1);
    expect(t.beat()).toBe(1);
    t.play();
    expect(t.beat()).toBe(1);
  });

  it("not returning, a stop holds where it is, and a mark while it plays waits for the next play's start only when stopped", () => {
    let now = 0;
    const t = createTransport({ clock: () => now });
    t.play();
    now += 1;
    t.mark(8);
    t.stop();
    expect(t.beat()).toBe(2);
    expect(t.returns).toBe(false);
  });

  it("says where its play began while it plays, and where it stands while stopped", () => {
    const { later, transport: t } = transport();
    t.seek(2);
    expect(t.playedFrom()).toBe(2);
    t.play();
    later(0.01);
    expect(t.beat()).toBeCloseTo(2.02, 9);
    expect(t.playedFrom()).toBe(2);
    t.stop();
    expect(t.playedFrom()).toBeCloseTo(2.02, 9);
  });

  it("says where its play had come when it was last stopped, or moved as it played, wherever the position is since", () => {
    let now = 0;
    const t = createTransport({ clock: () => now, returns: true });
    expect(t.playedTo()).toBe(0);
    t.play();
    now += 1;
    t.seek(16);
    expect(t.beat()).toBe(16);
    expect(t.playedTo()).toBe(2);
    now += 0.5;
    t.stop();
    // Back at the start marker, it had come a beat past where it was moved.
    expect(t.beat()).toBe(0);
    expect(t.playedTo()).toBe(17);
    // Moved while it plays nothing, its last play ended where it did.
    t.seek(8);
    expect(t.playedTo()).toBe(17);
    t.play({}, { resume: true });
    expect(t.beat()).toBe(17);
    t.stop();
  });

  it("gives the clock it runs on, to time what it does", () => {
    const { later, transport: t } = transport();
    later(2.5);
    expect(t.clock()).toBe(2.5);
  });

  it("waits where a play begins for what plays it to be heard, then goes", () => {
    const { later, transport: t } = transport();
    t.seek(2);
    const stop = t.subscribe(() => t.hold(0.05));
    t.play();
    expect(t.held()).toBeCloseTo(0.05, 9);
    later(0.04);
    expect(t.beat()).toBe(2);
    later(0.51);
    expect(t.held()).toBe(0);
    expect(t.beat()).toBeCloseTo(3, 9);
    // Moved while it plays, it waits there too.
    t.seek(8);
    later(0.05);
    expect(t.beat()).toBe(8);
    stop();
  });

  it("can be asked to wait again while it waits, for longer or for less, and not once it goes", () => {
    const { later, transport: t } = transport();
    const stop = t.subscribe(() => t.hold(1));
    t.play();
    stop();
    later(0.2);
    expect(t.hold(0.05)).toBe(true);
    later(0.55);
    expect(t.beat()).toBeCloseTo(1, 9);
    expect(t.hold(0.05)).toBe(false);
    expect(t.beat()).toBeCloseTo(1, 9);
  });

  it("waits on through a change of the tempo or of the loop", () => {
    const { later, transport: t } = transport();
    const stop = t.subscribe(() => t.hold(0.1));
    t.play();
    stop();
    later(0.05);
    t.tempo.set(60);
    t.loop("1.1", "3.1");
    expect(t.held()).toBeCloseTo(0.05, 9);
    later(1.05);
    expect(t.beat()).toBeCloseTo(1, 9);
  });

  it("does not wait after a count-in, whose beat is given, nor while stopped", () => {
    jest.useFakeTimers();
    let now = 0;
    const t = createTransport({ clock: () => now });
    t.countIn(1);
    const asked: boolean[] = [];
    const stop = t.subscribe(() => {
      if (!t.state().counting) {
        asked.push(t.hold(0.05));
      }
    });
    t.play({}, { countIn: true });
    now = 2;
    jest.advanceTimersByTime(2000);
    expect(t.state().playing).toBe(true);
    now = 2.5;
    expect(t.beat()).toBeCloseTo(1, 9);
    t.stop();
    expect(asked).not.toContain(true);
    stop();
    jest.useRealTimers();
  });

  it("seeks to bars, beats and sixteenths, or to beats", () => {
    const { transport: t } = transport();
    t.seek("3.2.3");
    expect(t.beat()).toBe(9.5);
    t.seek(16);
    expect(t.nameOf(t.beat())).toBe("5.1.1");
    const wrong = t.seek("3.9");
    expect(wrong.ok ? "" : wrong.error).toBe(
      'A position is bars.beats.sixteenths, such as "5.1.1", or beats from the start, such as 16. "3.9" is not.'
    );
  });

  it("keeps its state the same object through a seek, which its listeners still hear", () => {
    const { transport: t } = transport();
    const before = t.state();
    let heard = 0;
    t.subscribe(() => {
      heard += 1;
    });
    t.seek(4);
    expect(heard).toBeGreaterThan(0);
    expect(t.state()).toBe(before);
    t.loop(0, 8);
    expect(t.state()).not.toBe(before);
  });

  it("loops between two positions once it reaches the end", () => {
    const { later, transport: t } = transport();
    expect(t.loop("1.1", "2.1").ok).toBe(true);
    t.play();
    later(2.5);
    expect(t.beat()).toBe(1);
    t.loop(false);
    later(0.5);
    expect(t.beat()).toBe(2);
  });

  it("counts the turns of the loop since play began, a turn its position cannot tell from where it is", () => {
    const { later, transport: t } = transport();
    t.loop("1.1", "2.1");
    t.play();
    later(1.5);
    expect(t.turns()).toBe(0);
    later(1);
    expect([t.turns(), t.beat()]).toEqual([1, 1]);
    // Three turns on, past where it was: nothing looked while it went round.
    later(4.25);
    expect([t.turns(), t.beat()]).toEqual([3, 1.5]);
    t.seek(0);
    expect(t.turns()).toBe(0);
  });

  it("refuses a loop that ends before it starts", () => {
    const { transport: t } = transport();
    const result = t.loop("3.1", "2.1");
    expect(result.ok ? "" : result.error).toBe(
      "The loop's end, 2.1.1, must come after its start, 3.1.1."
    );
  });

  it("keeps the position where it is when the tempo changes", () => {
    const { later, transport: t } = transport();
    t.play();
    later(1);
    t.tempo.set(60);
    expect(t.beat()).toBe(2);
    later(1);
    expect(t.beat()).toBe(3);
  });

  it("runs at a tempo as it is dragged", () => {
    const { later, transport: t } = transport();
    t.play();
    later(1);
    t.tempo.begin();
    t.tempo.set(60);
    later(1);
    expect([t.beat(), t.bpm()]).toEqual([3, 60]);
    t.tempo.end();
    later(1);
    expect(t.beat()).toBe(4);
  });

  it("with tempoOnCommit, runs at the tempo it had until the drag lets go", () => {
    const { later, transport: t } = transport({ tempoOnCommit: true });
    t.play();
    later(1);
    t.tempo.begin();
    t.tempo.set(60);
    later(1);
    expect([t.beat(), t.bpm(), t.state().bpm]).toEqual([4, 120, 120]);
    // Another change told meanwhile leaves it so.
    t.metronome(true);
    expect(t.state().bpm).toBe(120);
    t.tempo.end();
    expect([t.beat(), t.bpm(), t.state().bpm]).toEqual([4, 60, 60]);
    later(1);
    expect(t.beat()).toBe(5);
  });

  it("with tempoOnCommit, a drag given up leaves it as it ran", () => {
    const { later, transport: t } = transport({ tempoOnCommit: true });
    t.play();
    t.tempo.begin();
    t.tempo.set(60);
    later(1);
    t.tempo.cancel();
    later(1);
    expect([t.beat(), t.bpm()]).toEqual([4, 120]);
  });
});

describe("Transport, at the arrangement's end", () => {
  /** Two bars at 120 BPM, four seconds, on a clock the test moves with the page's timers. */
  function song() {
    jest.useFakeTimers();
    let now = 0;
    const meter = createMeter({ length: 8 });
    const made = createTransport({ clock: () => now, meter });
    const reasons: string[] = [];
    made.subscribe((change) => {
      if (change.type === "commit") {
        reasons.push(change.reason);
      }
    });
    return {
      later: (seconds: number) => {
        now += seconds;
        jest.advanceTimersByTime(seconds * 1000);
      },
      reasons,
      transport: made,
    };
  }

  it("stops there, and plays from the start again", () => {
    const { later, reasons, transport: t } = song();
    t.play();
    later(3);
    expect(t.state().playing).toBe(true);
    later(1.5);
    expect(t.state().playing).toBe(false);
    expect(t.beat()).toBe(8);
    expect(reasons.at(-1)).toBe("end");
    t.play();
    expect(t.beat()).toBe(0);
    later(1);
    expect(t.beat()).toBe(2);
    t.stop();
    jest.useRealTimers();
  });

  it("goes no further than the end while it gets there, and loops on with the loop on", () => {
    const { later, transport: t } = song();
    t.seek(6);
    t.loop(0, 4);
    t.play();
    // Begun past the loop's end, it plays to the arrangement's end.
    later(1.5);
    expect(t.state().playing).toBe(false);
    expect(t.beat()).toBe(8);
    t.seek(0);
    t.play();
    later(10);
    expect(t.state().playing).toBe(true);
    expect(t.beat()).toBe(0);
    t.stop();
    jest.useRealTimers();
  });

  it("plays on past the end endless, as a recording does, from where it is, until it stops", () => {
    const { later, transport: t } = song();
    t.seek(8);
    t.play({}, { endless: true });
    expect(t.beat()).toBe(8);
    later(2);
    expect(t.state().playing).toBe(true);
    expect(t.beat()).toBe(12);
    t.stop();
    // Stopped, the end holds again: a play past it starts from the start.
    t.play();
    expect(t.beat()).toBe(0);
    t.stop();
    jest.useRealTimers();
  });

  it("ended endless before the end, plays on to it and stops there; past it, stops at once where it is", () => {
    const { later, reasons, transport: t } = song();
    t.play({}, { endless: true });
    expect(t.agent.read()).toMatchObject({ endless: true, playing: true });
    later(2);
    t.stopAtEnd();
    expect(t.agent.read()).not.toHaveProperty("endless");
    expect(t.state().playing).toBe(true);
    later(2.5);
    expect(t.state().playing).toBe(false);
    expect(t.beat()).toBe(8);
    expect(reasons.at(-1)).toBe("end");
    // Past the end, as a recording goes, from the end where it stopped: stopped where it is, not drawn back.
    t.play({}, { endless: true });
    later(1);
    expect(t.beat()).toBe(10);
    t.stopAtEnd({ reason: "record", source: "agent" });
    expect(t.state().playing).toBe(false);
    expect(t.beat()).toBe(10);
    expect(reasons.at(-1)).toBe("record");
    // Played, not endless, it has nothing to end.
    t.seek(0);
    t.play();
    expect(t.stopAtEnd()).toMatchObject({ ok: true, playing: true });
    t.stop();
    jest.useRealTimers();
  });

  it("a play asked endless while it plays goes on endless, and a plain play keeps it so", () => {
    const { later, transport: t } = song();
    t.play();
    t.play({}, { endless: true });
    t.play();
    later(5);
    expect(t.state().playing).toBe(true);
    expect(t.beat()).toBe(10);
    t.stop();
    jest.useRealTimers();
  });
});

describe("Transport, its run", () => {
  const count = {
    bar: 4,
    beat: 1,
    beats: 4,
    origin: {},
    seconds: 2,
    start: 0,
    timer: setTimeout(() => undefined, 0),
  };
  clearTimeout(count.timer);
  const counted = () => count;
  const stopped: TransportRun = { kind: "stopped" };
  const playing: TransportRun = { endless: false, kind: "playing" };

  it("stopped, plays at once, or counts in first when asked, endless as asked", () => {
    expect(
      runOnPlay(stopped, { countIn: false, endless: false }, counted)
    ).toEqual(playing);
    expect(
      runOnPlay(stopped, { countIn: true, endless: true }, counted)
    ).toEqual({ count, endless: true, kind: "counting" });
  });

  it("counting or playing, a play goes on: endless once either asked it, never less", () => {
    let made = 0;
    const counting = () => {
      made += 1;
      return count;
    };
    const going: TransportRun = { count, endless: false, kind: "counting" };
    expect(runOnPlay(going, { countIn: true, endless: false }, counting)).toBe(
      going
    );
    expect(
      runOnPlay(playing, { countIn: true, endless: true }, counting)
    ).toEqual({ endless: true, kind: "playing" });
    const endless: TransportRun = { endless: true, kind: "playing" };
    expect(
      runOnPlay(endless, { countIn: false, endless: false }, counting)
    ).toBe(endless);
    // A count-in is counted only from a stop.
    expect(made).toBe(0);
  });

  it("plays when its count-in ends, endless as it counted", () => {
    expect(runOnCounted({ count, endless: true, kind: "counting" })).toEqual({
      endless: true,
      kind: "playing",
    });
    expect(runOnCounted(playing)).toBe(playing);
    expect(runOnCounted(stopped)).toBe(stopped);
  });

  it("stops at the arrangement's end unless endless, and ended endless stops there again", () => {
    expect(runAtEnd(playing)).toEqual(stopped);
    const endless: TransportRun = { endless: true, kind: "playing" };
    expect(runAtEnd(endless)).toBe(endless);
    expect(runBounded(endless)).toEqual(playing);
    expect(runBounded({ count, endless: true, kind: "counting" })).toEqual({
      count,
      endless: false,
      kind: "counting",
    });
    expect(runBounded(playing)).toBe(playing);
    expect(runBounded(stopped)).toBe(stopped);
  });
});

describe("Transport, its metronome", () => {
  it("switches on and off, says it, and an agent switches and reads it", () => {
    const { transport: t } = transport();
    const reasons: string[] = [];
    t.subscribe(
      (change) => change.type === "commit" && reasons.push(change.reason)
    );
    expect(t.metronome()).toStrictEqual({ metronome: "on", ok: true });
    expect(t.state().metronome).toBe(true);
    expect(t.metronome(true)).toStrictEqual({ metronome: "on", ok: true });
    expect(t.metronome("loud").ok).toBe(false);
    expect(
      t.agent.call("metronome", [false], {
        reason: "call",
        source: "agent",
      })
    ).toStrictEqual({
      metronome: "off",
      ok: true,
    });
    expect(t.agent.read()).toMatchObject({ metronome: "off" });
    expect(reasons).toStrictEqual(["metronome", "call"]);
  });
});

describe("Transport, its count-in", () => {
  /** In 3/4 from bar 3 at 120 BPM, on a clock the test moves with the page's timers. */
  function counted() {
    jest.useFakeTimers();
    let now = 0;
    const meter = createMeter({ length: 32 });
    meter.signature("1.1", "3/4");
    const made = createTransport({ clock: () => now, meter });
    made.seek(6);
    const reasons: string[] = [];
    made.subscribe((change) => {
      if (change.type === "commit") {
        reasons.push(change.reason);
      }
    });
    return {
      later: (seconds: number, timers = seconds) => {
        now += seconds;
        jest.advanceTimersByTime(timers * 1000);
      },
      reasons,
      transport: made,
    };
  }

  it("is switched on and off, given a length that switches it on, and refuses another", () => {
    const { transport: t } = counted();
    expect(t.state().countIn).toStrictEqual({ bars: 1, on: false });
    expect(t.countIn()).toStrictEqual({ countIn: "1 bar", ok: true });
    expect(t.countIn(false)).toStrictEqual({ countIn: "off", ok: true });
    expect(
      t.agent.call("countIn", [2], { reason: "call", source: "agent" })
    ).toStrictEqual({
      countIn: "2 bars",
      ok: true,
    });
    expect(t.countIn(3)).toStrictEqual({
      error:
        "The count-in is switched with true or false, given a length of 1, 2, 4 bars, or the other way round with nothing. 3 is not.",
      ok: false,
    });
    jest.useRealTimers();
  });

  it("counts its bars before a play that asks for it, the transport waiting, then plays from when it was due", () => {
    const { later, reasons, transport: t } = counted();
    t.countIn(2);
    // A plain play does not count.
    t.play();
    expect(t.state().counting).toBe(false);
    t.stop();
    expect(t.play({}, { countIn: true })).toMatchObject({
      counting: true,
      playing: false,
    });
    // Two bars of 3/4: six beats, three seconds.
    expect(t.countdown()).toStrictEqual({ bar: 3, beat: 1, beats: 6, left: 6 });
    later(1);
    expect(t.countdown()?.left).toBe(4);
    expect(t.beat()).toBe(6);
    expect(t.agent.read()).toMatchObject({ counting: "4 beats left" });
    // The page's timer comes a quarter of a second late: the position runs from when the count ended.
    later(2.25, 2.25);
    expect(t.state()).toMatchObject({ counting: false, playing: true });
    expect(t.countdown()).toBeUndefined();
    expect(t.beat()).toBe(6.5);
    // The length set, a plain play and its stop, then the count-in and the play at its end.
    expect(reasons).toStrictEqual([
      "countIn",
      "play",
      "stop",
      "countIn",
      "play",
    ]);
    t.stop();
    jest.useRealTimers();
  });

  it("plays from where it counted in, never before it, the page's timer coming early", () => {
    const { later, transport: t } = counted();
    t.countIn(2);
    t.play({}, { countIn: true });
    // The timer due at three seconds comes a millisecond before the clock says.
    later(2.999, 3);
    expect(t.state()).toMatchObject({ counting: false, playing: true });
    expect(t.beat()).toBe(6);
    later(0.5, 0.5);
    expect(t.beat()).toBeCloseTo(6.998, 6);
    t.stop();
    jest.useRealTimers();
  });

  it("waits where it begins for what clicks it to be heard, and plays on the beat it counts", () => {
    const { later, transport: t } = counted();
    t.countIn(1);
    // The first time for the audio to be ready, then for the time the speakers take.
    const stop = t.subscribe(() => t.hold(1));
    t.play({}, { countIn: true });
    stop();
    later(0.3);
    expect(t.countdown()?.left).toBe(3);
    expect(t.hold(0.25)).toBe(true);
    expect(t.held()).toBeCloseTo(0.25, 9);
    later(0.75);
    expect(t.held()).toBe(0);
    expect(t.countdown()?.left).toBeCloseTo(2, 9);
    // It counts: it waits no more.
    expect(t.hold(0.25)).toBe(false);
    later(0.99);
    expect(t.state()).toMatchObject({ counting: true, playing: false });
    later(0.26);
    expect(t.state()).toMatchObject({ counting: false, playing: true });
    expect(t.beat()).toBeCloseTo(6.5, 9);
    t.stop();
    jest.useRealTimers();
  });

  it("counts on through a seek, on its beat, whatever listens asks", () => {
    const { later, transport: t } = counted();
    t.countIn(1);
    t.play({}, { countIn: true });
    const asked: boolean[] = [];
    const stop = t.subscribe(() => asked.push(t.hold(0.25)));
    later(0.5);
    t.seek(12);
    expect(asked).not.toContain(true);
    expect(t.countdown()?.left).toBeCloseTo(2, 9);
    stop();
    later(1.5);
    expect(t.beat()).toBeCloseTo(13, 9);
    t.stop();
    jest.useRealTimers();
  });

  it("stops while it waits, playing nothing", () => {
    const { later, transport: t } = counted();
    t.countIn(1);
    const stop = t.subscribe(() => t.hold(1));
    t.play({}, { countIn: true });
    stop();
    later(0.5);
    t.stop();
    expect(t.held()).toBe(0);
    later(5);
    expect(t.state()).toMatchObject({ counting: false, playing: false });
    expect(t.beat()).toBe(6);
    jest.useRealTimers();
  });

  it("counts the beats of the signature at the position: the eighths of 6/8", () => {
    const { transport: t } = counted();
    const meter = createMeter({ length: 32 });
    meter.signature("1.1", "6/8");
    const eighths = createTransport({ clock: () => 0, meter });
    eighths.countIn(true);
    eighths.play({}, { countIn: true });
    // Six eighths, three quarters: a second and a half at 120 BPM.
    expect(eighths.countdown()).toStrictEqual({
      bar: 6,
      beat: 0.5,
      beats: 6,
      left: 6,
    });
    eighths.stop();
    t.stop();
    jest.useRealTimers();
  });

  it("stops during its count-in, playing nothing", () => {
    const { later, transport: t } = counted();
    t.countIn(true);
    t.play({}, { countIn: true });
    later(0.5);
    t.stop();
    expect(t.state()).toMatchObject({ counting: false, playing: false });
    later(5);
    expect(t.state().playing).toBe(false);
    expect(t.beat()).toBe(6);
    jest.useRealTimers();
  });
});

describe("Transport, its changes", () => {
  it("says who played, stopped and changed the tempo", () => {
    const { transport: t } = transport();
    const commits: ModelChange[] = [];
    t.subscribe((change) => change.type === "commit" && commits.push(change));
    t.play({ source: "keyboard" });
    t.tempo.set("128 BPM", { source: "agent" });
    t.stop({ source: "mouse" });
    expect(
      commits.map((change) => [change.reason, change.source])
    ).toStrictEqual([
      ["play", "keyboard"],
      ["set", "agent"],
      ["stop", "mouse"],
    ]);
    expect(t.state()).toStrictEqual({
      automationArm: false,
      bpm: 128,
      countIn: { bars: 1, on: false },
      counting: false,
      loop: { end: 16, on: false, start: 0 },
      metronome: false,
      playing: false,
      punch: { in: false, out: false },
    });
  });
});

describe("Transport, its punch", () => {
  it("switches punch in and out, given or the other way round", () => {
    const { transport: t } = transport();
    const commits: ModelChange[] = [];
    t.subscribe((change) => change.type === "commit" && commits.push(change));
    expect(t.punch("in", undefined, { source: "mouse" })).toStrictEqual({
      ok: true,
      punch: "in",
    });
    expect(t.punch("out", true)).toStrictEqual({
      ok: true,
      punch: "in and out",
    });
    t.punch("out", true);
    expect(t.punch("in", false)).toStrictEqual({ ok: true, punch: "out" });
    expect(t.state().punch).toStrictEqual({ in: false, out: true });
    // The same value twice is no change.
    expect(
      commits.map((change) => [change.reason, change.source])
    ).toStrictEqual([
      ["punch", "mouse"],
      ["punch", "programmatic"],
      ["punch", "programmatic"],
    ]);
  });

  it("refuses an edge that is neither in nor out", () => {
    const { transport: t } = transport();
    const result = t.punch("start");
    expect(result.ok ? "" : result.error).toBe(
      'punch takes "in" or "out", then true or false. "start" is neither.'
    );
    const wrong = t.punch("in", "yes");
    expect(wrong.ok ? "" : wrong.error).toBe(
      'punch in is switched with true or false, or the other way round with nothing. "yes" is not.'
    );
  });
});

describe("Transport, as an agent sees it", () => {
  it("reads in bars, and plays, seeks, loops and sets the tempo", async () => {
    const agent = createModelAgent();
    const { later, transport: t } = transport();
    agent.register(t);
    const result = await agent.act({
      steps: [
        { action: "seek", args: ["5.1"], ref: "Transport" },
        { action: "tempo", args: ["90 BPM"], ref: "Transport" },
        { action: "loop", args: ["5.1", "9.1"], ref: "Transport" },
        { action: "punch", args: ["in", true], ref: "Transport" },
        { action: "play", ref: "Transport" },
      ],
    });
    expect(result.ok).toBe(true);
    later(2);
    expect(agent.snapshot()[0]).toStrictEqual({
      actions: [
        "play",
        "stop",
        "seek",
        "loop",
        "punch",
        "metronome",
        "countIn",
        "automationArm",
        "tempo",
      ],
      automationArm: "off",
      bpm: 90,
      component: "transport",
      countIn: "off",
      label: "Transport",
      loop: "5.1.1 to 9.1.1",
      metronome: "off",
      playing: true,
      position: "5.4.1",
      punch: "in",
      ref: "transport",
      signature: "4/4",
    });
  });
});

describe("Transport, as a player", () => {
  it("plays, pauses and goes elsewhere in seconds, through the meter's tempi", () => {
    let now = 0;
    const meter = createMeter({ length: 64, tempi: [{ at: 8, bpm: 60 }] });
    const t = createTransport({ clock: () => now, meter });
    const player = playerOfTransport(t, { length: 16, meter });
    // 8 beats at 120 then 8 at 60: 4 s and 8 s.
    expect(player.duration).toBe(12);
    let heard = 0;
    const stop = player.subscribe(() => {
      heard += 1;
    });
    player.play();
    expect(player.playing).toBe(true);
    now = 6;
    expect(t.beat()).toBe(10);
    expect(player.time).toBe(6);
    player.pause();
    player.time = 2;
    expect(t.beat()).toBe(4);
    expect(heard).toBeGreaterThan(2);
    stop();
  });

  it("lasts as long as the meter's length, heard as it changes", () => {
    const meter = createMeter({ length: 16 });
    const player = playerOfTransport(createTransport({ meter }), {
      length: meter.length,
      meter,
    });
    // 16 beats at 120.
    expect(player.duration).toBe(8);
    let heard = 0;
    const stop = player.subscribe(() => {
      heard += 1;
    });
    meter.set({ ...meter.get(), length: 32 });
    expect(player.duration).toBe(16);
    expect(heard).toBe(2);
    stop();
  });
});

describe("Transport, its automation arm", () => {
  it("is switched on and off, the other way round with nothing, and refuses another", () => {
    const t = createTransport();
    expect(t.state().automationArm).toBe(false);
    expect(t.automationArm()).toStrictEqual({ automationArm: "on", ok: true });
    expect(t.state().automationArm).toBe(true);
    expect(
      t.agent.call("automationArm", [false], {
        reason: "call",
        source: "agent",
      })
    ).toStrictEqual({ automationArm: "off", ok: true });
    expect(t.automationArm("on")).toMatchObject({ ok: false });
  });
});
