import { afterEach, beforeEach, describe, expect, jest, test } from "bun:test";
import { defineDevice } from "@/engine/device";
import type { ClipPlayerMessage, PlaybackState } from "@/engine/playback";
import type { Track } from "@/models/tracks";
import type { Transport } from "@/models/transport";
import { createArrangementPlayer } from "@/registry/lib/arrangement/arrangement-player";
import { createArrangementSession } from "@/registry/lib/arrangement/arrangement-session";
import { deviceFinder, playableDevice } from "@/registry/lib/devices/rack";

const RATE = 48_000;
/** How late the speakers play what the context makes, in seconds. */
const SPEAKERS = 0.03;

/** What the clip players were told to play, in order. */
let told: PlaybackState[] = [];
/** The clicks told and not taken back. */
let clicks = new Set<Click>();
/** What the instrument of the keys was asked, in order, and for when. */
let keys: { at: number; asked: "on" | "release" }[] = [];
/** The notes the instrument of the keys holds, by their ids. */
let held = new Set<unknown>();
/** What each test opened, let go once it is over, passed or not. */
let opened: (() => void)[] = [];

const param = () => ({
  setTargetAtTime: () => undefined,
  setValueAtTime: () => undefined,
  value: 0,
});

/** A node of the audio graph that makes no sound. */
class SilentNode {
  readonly context: unknown;
  readonly delayTime = param();
  readonly gain = param();
  /** Where its sound goes last. */
  into: unknown;
  constructor(context?: unknown) {
    this.context = context;
  }
  connect<T>(to: T): T {
    this.into = to;
    return to;
  }
  disconnect() {
    return this;
  }
}

/** A clip player's node, which keeps what it is told. */
class ToldNode extends SilentNode {
  readonly port = {
    close: () => undefined,
    onmessage: undefined as
      | ((event: { data: { id: number } }) => void)
      | undefined,
    postMessage: (message: ClipPlayerMessage) => {
      if (message.type === "state") {
        told.push(message.state);
      }
      if (message.type === "sync") {
        this.port.onmessage?.({ data: { id: message.id } });
      }
    },
  };
}

/** A click of the metronome or of a count-in. */
class Click extends SilentNode {
  buffer: unknown;
  at = 0;
  start(at: number) {
    this.at = at;
    clicks.add(this);
  }
  override disconnect() {
    clicks.delete(this);
    return this;
  }
}

/** To the hundredth of a second. */
const hundredths = (seconds: number) => Math.round(seconds * 100) / 100;

/** When each click told comes, in seconds of the audio clock. */
const clicksAt = () => [...clicks].map(({ at }) => hundredths(at)).toSorted();

/** When each click told comes out, after what it waits on its way. */
const clicksHeardAt = () =>
  [...clicks]
    .map((click) => {
      let heard = click.at;
      let node: unknown = click;
      while (node instanceof SilentNode) {
        heard += node.delayTime.value;
        node = node.into;
      }
      return hundredths(heard);
    })
    .toSorted();

/** What the keys were asked last, and for when. */
const asked = () =>
  keys.map(({ asked: what, at }) => `${what} ${hundredths(at)}`);

/** A page's audio that makes no sound: its clock stands still until it runs, then goes with the page's. */
const silentAudio = () => {
  let began: number | undefined;
  let run: () => void = () => undefined;
  const running = new Promise<void>((resolve) => {
    run = resolve;
  });
  const node = () => new SilentNode(context);
  const context = {
    audioWorklet: { addModule: () => running },
    baseLatency: SPEAKERS,
    createBuffer: (_channels: number, length: number) => ({
      copyToChannel: () => undefined,
      getChannelData: () => new Float32Array(length),
    }),
    createBufferSource: () => new Click(context),
    createChannelMerger: node,
    createChannelSplitter: node,
    createConvolver: node,
    createDelay: node,
    createGain: (): SilentNode => new SilentNode(context),
    get currentTime() {
      return began === undefined ? 0 : (performance.now() - began) / 1000;
    },
    destination: new SilentNode(),
    resume: () => running,
    sampleRate: RATE,
  };
  return {
    context,
    /** Has it run, with the clip players' worklet loaded in it. */
    run: () => {
      began = performance.now();
      run();
    },
  };
};

/** An instrument that keeps what it is asked. */
const KEYS = playableDevice(
  defineDevice({
    description: "Keeps what it is asked.",
    id: "test.keys",
    kind: "instrument",
    name: "Keys",
    parameters: [],
  }),
  (ctx) => ({
    dispose: () => undefined,
    noteOff: (timing) => {
      held.delete(timing?.id);
    },
    noteOn: (_note, timing) => {
      held.add(timing?.id);
      keys.push({ asked: "on", at: timing?.at ?? 0 });
    },
    output: ctx.createGain(),
    release: (at = 0) => {
      held.clear();
      keys.push({ asked: "release", at });
    },
    update: () => undefined,
  }),
  { mono: true }
);

/** How late an effect that looks ahead lets the sound out, in seconds. */
const LOOKAHEAD = 0.1;

/** An effect that looks ahead, as a limiter does. */
const LATE = playableDevice(
  defineDevice({
    description: "Lets the sound out late.",
    id: "test.late",
    latency: () => LOOKAHEAD,
    name: "Late",
    parameters: [],
  }),
  (ctx) => ({
    dispose: () => undefined,
    input: ctx.createGain(),
    output: ctx.createGain(),
    update: () => undefined,
  })
);

/** An effect another track keys. */
const KEYED = playableDevice(
  defineDevice({
    description: "Listens to another track.",
    id: "test.keyed",
    name: "Keyed",
    parameters: [],
    sidechain: true,
  }),
  (ctx) => ({
    dispose: () => undefined,
    input: ctx.createGain(),
    output: ctx.createGain(),
    sidechain: ctx.createGain(),
    update: () => undefined,
  })
);

/** Lets what waits for a promise go on. */
const settled = async () => {
  for (let turn = 0; turn < 50; turn += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: each turn waits for the one before it
    await Promise.resolve();
  }
};

/** The page's clock and timers `ms` later. */
const later = async (ms: number) => {
  jest.advanceTimersByTime(ms);
  await settled();
};

/**
 * A track of sound and one of notes, 64 beats at 120 bpm, a note held over
 * the first eight, and their player, its audio not made yet. `first` hears
 * the transport before the player does; `late` puts an effect that looks ahead
 * on the track of sound; `more` tracks come after them; `waits` says whether the transport
 * can wait for it (`hold`), as ours does and an app's own may not.
 */
function played({
  first,
  late = false,
  more = [],
  waits = true,
}: {
  first?: (transport: Transport) => void;
  late?: boolean;
  more?: Track[];
  waits?: boolean;
} = {}) {
  const session = createArrangementSession({
    context: () => null,
    data: {
      bpm: 120,
      clips: [
        { id: "held", lane: "keys", length: 16, source: "notes", start: 0 },
      ],
      length: 64,
      sources: [
        {
          id: "notes",
          kind: "midi",
          length: 16,
          notes: [{ id: "n", lane: "60", length: 8, start: 0 }],
        },
      ],
      tracks: [
        {
          devices: late ? [{ device: "test.late", id: "l", state: {} }] : [],
          id: "drums",
          name: "Drums",
        },
        {
          devices: [
            { device: "test.keys", id: "k", instrument: true, state: {} },
          ],
          id: "keys",
          kind: "midi",
          name: "Keys",
        },
        ...more,
      ],
    },
    input: { start: () => Promise.reject(new Error("No input here.")) },
    notes: { start: () => Promise.reject(new Error("No notes here.")) },
  });
  const { transport } = session;
  first?.(transport);
  const audio = silentAudio();
  const player = createArrangementPlayer({
    ...session,
    context: () => audio.context as unknown as BaseAudioContext,
    devices: deviceFinder([KEYS, KEYED, LATE]),
    transport: waits ? transport : { ...transport, hold: undefined },
  });
  opened.push(() => {
    transport.stop();
    player.dispose();
  });
  return {
    audio,
    player,
    /** Has the audio run, and be ready. */
    ready: async () => {
      audio.run();
      await settled();
    },
    session,
    transport,
  };
}

/** The same, played from the start, its audio ready. */
async function playing(options?: Parameters<typeof played>[0]) {
  const made = played(options);
  made.transport.play();
  await made.ready();
  return made;
}

/** The same, a bar counted in before it plays from `from`: two seconds. */
async function counting(from = 0, options?: Parameters<typeof played>[0]) {
  const made = await playing(options);
  const { transport } = made;
  transport.stop();
  transport.seek(from);
  keys = [];
  transport.countIn(1);
  transport.play({}, { countIn: true });
  return made;
}

/** The clicks of a bar at 120 bpm, told 20 ms ahead, and the frame the play after them starts at. */
const BAR = [0.02, 0.52, 1.02, 1.52];
const AFTER_BAR = 2.02 * RATE;

const { AudioWorkletNode: before } = globalThis;

beforeEach(() => {
  jest.useFakeTimers();
  told = [];
  clicks = new Set();
  keys = [];
  held = new Set();
  opened = [];
  globalThis.AudioWorkletNode = ToldNode as unknown as typeof AudioWorkletNode;
});

afterEach(() => {
  for (const close of opened) {
    close();
  }
  globalThis.AudioWorkletNode = before;
  jest.useRealTimers();
});

describe("createArrangementPlayer, as the transport goes", () => {
  test("TRN-004: a seek while it plays has the clips play from there", async () => {
    const { transport } = await playing();
    expect(told.at(-1)).toMatchObject({ playing: true });
    transport.seek(18);
    expect(told.at(-1)).toMatchObject({ playing: true, position: 9 * RATE });
  });

  test("a seek while stopped has them stand there", async () => {
    const { transport } = await playing();
    transport.stop();
    transport.seek(18);
    expect(told.at(-1)).toMatchObject({ playing: false, position: 9 * RATE });
  });

  test("a change of the transport is told to them once, a switch not at all", async () => {
    const { transport } = await playing();
    const { length } = told;
    transport.stop();
    expect(told.length).toBe(length + 1);
    transport.seek(18);
    expect(told.length).toBe(length + 2);
    transport.play();
    expect(told.length).toBe(length + 3);
    transport.metronome(true);
    transport.countIn(true);
    transport.punch("in", true);
    transport.automationArm(true);
    expect(told.length).toBe(length + 3);
  });

  test("a play is heard though another listener turns a switch as it begins", async () => {
    const { ready, transport } = played({
      first: (each) =>
        each.subscribe(() => {
          if (each.state().playing) {
            each.metronome(true);
          }
        }),
    });
    transport.play();
    await ready();
    expect(told.at(-1)).toMatchObject({ playing: true });
  });

  test("a tempo dragged moves the playhead as the clips play, once it is let go", async () => {
    const { transport } = await playing();
    const { length } = told;
    await later(1000);
    transport.tempo.begin();
    transport.tempo.set(60);
    await later(1000);
    // Two seconds at 120 bpm, less the moment the play waited to be heard.
    expect(hundredths(transport.beat())).toBe(3.9);
    expect(told.length).toBe(length);
    transport.tempo.end();
    expect(told.length).toBe(length + 1);
    await later(1000);
    expect(hundredths(transport.beat())).toBe(4.9);
  });

  test("a track added with a change of tempo plays", async () => {
    const { session } = await playing();
    session.meter.tempo(32, 90);
    session.tracks.add();
    await settled();
    const { length } = told;
    session.transport.stop();
    // Two tracks of sound, each told of the stop.
    expect(told.length).toBe(length + 2);
  });

  test("a note held where a play starts is heard from there", async () => {
    const { transport } = await playing();
    transport.stop();
    transport.seek(4);
    keys = [];
    transport.play();
    expect(asked()).toEqual(["release 0", "on 0.02"]);
  });
});

describe("createArrangementPlayer, its audio starting", () => {
  test("a play waits for it, and plays once it is ready", async () => {
    const { ready, transport } = played();
    transport.play();
    await later(300);
    expect(transport.beat()).toBe(0);
    expect(keys).toEqual([]);
    await ready();
    expect(told.at(-1)).toMatchObject({
      at: 0.02 * RATE,
      playing: true,
      position: 0,
    });
    expect(asked()).toEqual(["release 0", "on 0.02"]);
  });

  test("a play waits a second for it at most, its clips joining it later", async () => {
    const { ready, transport } = played();
    transport.play();
    await later(1000);
    expect(asked()).toEqual(["release 0", "on 0.02"]);
    await later(1000);
    expect(transport.beat()).toBeCloseTo(2, 9);
    await ready();
    // On its way since: it played ahead by the lead and the speakers' delay.
    expect(told).toHaveLength(1);
    expect(told[0]).toMatchObject({
      at: 0.02 * RATE,
      playing: true,
      position: 0.05 * RATE,
    });
    // The note that plays goes on.
    expect(asked()).toEqual(["release 0", "on 0.02"]);
  });

  test("a play stopped meanwhile plays nothing", async () => {
    const { ready, transport } = played();
    transport.play();
    transport.stop();
    await ready();
    expect(told.some((state) => state.playing)).toBe(false);
  });

  test("the first key is held on as it gets ready", async () => {
    const { player, ready } = played();
    player.monitor(["keys"], { on: true, pitch: 60, velocity: 0.8 });
    keys = keys.slice(-1);
    await later(300);
    await ready();
    expect(asked()).toEqual(["on 0"]);
  });

  test("a key held after a play was stopped is held on too", async () => {
    const { player, ready, transport } = played();
    transport.play();
    transport.stop();
    player.monitor(["keys"], { on: true, pitch: 60, velocity: 0.8 });
    keys = keys.slice(-1);
    await later(300);
    await ready();
    expect(asked()).toEqual(["on 0"]);
  });

  test("a count-in waits for it too: its clicks are even, the play after them on its beat", async () => {
    const { ready, transport } = played();
    transport.countIn(1);
    transport.play({}, { countIn: true });
    await later(300);
    expect(clicksAt()).toEqual([]);
    expect(transport.countdown()?.left).toBe(4);
    await ready();
    expect(clicksAt()).toEqual(BAR);
    expect(told.at(-1)).toMatchObject({
      at: AFTER_BAR,
      playing: true,
      position: 0,
    });
    // The transport plays as the speakers do.
    await later((2.02 + SPEAKERS) * 1000 - 1);
    expect(transport.state().playing).toBe(false);
    await later(1);
    expect(transport.state().playing).toBe(true);
  });

  test("on a transport that cannot wait, the play after a count-in is where the transport is", async () => {
    const { ready, transport } = played({ waits: false });
    transport.countIn(1);
    transport.play({}, { countIn: true });
    await later(300);
    await ready();
    await later(1699);
    expect(told.some((state) => state.playing)).toBe(false);
    await later(1);
    // Played ahead by the lead and the speakers' delay, 1.7 seconds after the audio ran.
    expect(told.at(-1)).toMatchObject({
      at: 1.72 * RATE,
      playing: true,
      position: 0.05 * RATE,
    });
  });

  test("a count-in stopped meanwhile clicks nothing", async () => {
    const { ready, transport } = played();
    transport.countIn(1);
    transport.play({}, { countIn: true });
    transport.stop();
    await ready();
    expect(clicksAt()).toEqual([]);
    expect(told.some((state) => state.playing)).toBe(false);
  });
});

describe("createArrangementPlayer, a key held by hand", () => {
  const PRESSED = { on: true, pitch: 60, velocity: 0.8 };

  test("it sounds on as the transport plays, moves and stops, and the notes of the clips do not", async () => {
    const { player, transport } = await playing();
    transport.stop();
    expect(held.size).toBe(0);
    player.monitor(["keys"], PRESSED);
    const [key] = held;
    transport.play();
    expect(held.size).toBe(2);
    transport.seek(18);
    expect([...held]).toEqual([key]);
    transport.seek(2);
    transport.stop();
    expect([...held]).toEqual([key]);
  });

  test("it is let go as the hand lets it go, whatever the transport did", async () => {
    const { player, transport } = await playing();
    player.monitor(["keys"], PRESSED);
    transport.stop();
    expect(held.size).toBe(1);
    player.monitor(["keys"], { ...PRESSED, on: false });
    expect(held.size).toBe(0);
    transport.play();
    transport.stop();
    expect(held.size).toBe(0);
  });
});

describe("createArrangementPlayer, a track nobody hears", () => {
  /** What the keys were asked to begin once it plays, their track muted before, or another soloed. */
  const begun = async (by: "mute" | "solo", more?: Track[]) => {
    keys = [];
    const { ready, session, transport } = played({ more });
    if (by === "mute") {
      session.tracks.mute("keys", true);
    } else {
      session.tracks.solo("drums", true);
    }
    transport.play();
    await ready();
    return asked().filter((each) => each.startsWith("on"));
  };

  test("its notes are left out, muted or silenced by a solo", async () => {
    expect(await begun("mute")).toEqual([]);
    expect(await begun("solo")).toEqual([]);
  });

  test("they play while the track keys a device of another", async () => {
    const ducked: Track = {
      devices: [{ device: "test.keyed", id: "d", key: "keys", state: {} }],
      id: "pad",
      name: "Pad",
    };
    expect(await begun("mute", [ducked])).toEqual(["on 0.02"]);
    expect(await begun("solo", [ducked])).toEqual(["on 0.02"]);
  });

  test("they play for a return that takes them before the fader, which a mute lets through and a solo elsewhere does not", async () => {
    const verb: Track = { id: "verb", kind: "return", name: "Reverb" };
    expect(await begun("mute", [{ ...verb, preFader: true }])).toEqual([
      "on 0.02",
    ]);
    expect(await begun("solo", [{ ...verb, preFader: true }])).toEqual([]);
    expect(await begun("mute", [verb])).toEqual([]);
  });

  test("heard again while it plays, the note held then sounds from there, to its end", async () => {
    const { ready, session, transport } = played();
    session.tracks.mute("keys", true);
    transport.play();
    await ready();
    await later(1000);
    expect(held.size).toBe(0);
    session.tracks.mute("keys", false);
    await settled();
    expect(asked().at(-1)).toBe("on 1");
    expect(held.size).toBe(1);
    await later(2700);
    expect(held.size).toBe(1);
    await later(400);
    expect(held.size).toBe(0);
  });

  test("a note begun before its track was muted sounds on, and is not begun twice", async () => {
    const { session } = await playing();
    session.tracks.mute("keys", true);
    await later(1000);
    session.tracks.mute("keys", false);
    await later(100);
    expect(asked().filter((each) => each.startsWith("on"))).toEqual([
      "on 0.02",
    ]);
  });

  test("a note over by then is not heard late", async () => {
    const { ready, session, transport } = played();
    session.tracks.mute("keys", true);
    transport.play();
    await ready();
    await later(5000);
    session.tracks.mute("keys", false);
    await later(100);
    expect(asked().filter((each) => each.startsWith("on"))).toEqual([]);
  });
});

describe("createArrangementPlayer, its mix made late by an effect", () => {
  test("the metronome clicks as late as the mix comes out", async () => {
    const { ready, transport } = played({ late: true });
    transport.metronome(true);
    transport.play();
    await ready();
    expect(told.at(-1)).toMatchObject({ at: 0.02 * RATE, position: 0 });
    expect(clicksHeardAt()[0]).toBe(hundredths(0.02 + LOOKAHEAD));
  });

  test("a count-in clicks as late too, and the play it leads to is on its beat", async () => {
    await counting(0, { late: true });
    expect(clicksHeardAt()).toEqual(
      BAR.map((at) => hundredths(at + LOOKAHEAD))
    );
    expect(told.at(-1)).toMatchObject({ at: AFTER_BAR, position: 0 });
  });

  test("the playhead leaves the count-in's last beat as the mix is heard", async () => {
    const { transport } = await counting(0, { late: true });
    await later((2.02 + LOOKAHEAD + SPEAKERS) * 1000 - 1);
    expect(transport.state().playing).toBe(false);
    await later(1);
    expect(transport.state().playing).toBe(true);
  });
});

describe("createArrangementPlayer, during a count-in", () => {
  test("it clicks each beat, and tells the play they lead to ahead", async () => {
    await counting();
    expect(clicksAt()).toEqual(BAR);
    expect(told.at(-1)).toMatchObject({
      at: AFTER_BAR,
      playing: true,
      position: 0,
    });
  });

  test("a seek has that play start there, on the same beat", async () => {
    const { transport } = await counting();
    await later(600);
    transport.seek(18);
    expect(told.at(-1)).toMatchObject({
      at: AFTER_BAR,
      playing: true,
      position: 9 * RATE,
    });
    expect(clicksAt()).toEqual(BAR);
  });

  test("a seek too late to be told ahead has nothing play from where it was", async () => {
    const { transport } = await counting();
    // Ten milliseconds before the play: closer than its players are told.
    await later(2010);
    transport.seek(18);
    expect(told.at(-1)).toMatchObject({ at: AFTER_BAR, playing: false });
    await later(60);
    expect(told.at(-1)?.playing).toBe(true);
    expect(told.at(-1)?.position).toBeGreaterThan(9 * RATE);
  });

  test("a loop moved is the one that play goes round", async () => {
    const { transport } = await counting();
    transport.loop(0, 8);
    expect(told.at(-1)).toMatchObject({
      at: AFTER_BAR,
      loop: [0, 4 * RATE],
      playing: true,
    });
    expect(clicksAt()).toEqual(BAR);
  });

  test("a change of the song's tempi leaves its clicks and its beat", async () => {
    const { session } = await counting(32);
    session.meter.tempo(16, 60);
    await settled();
    expect(clicksAt()).toEqual(BAR);
    // The same beat, now 24 seconds in: sixteen beats at 120 bpm, sixteen at 60.
    expect(told.at(-1)).toMatchObject({
      at: AFTER_BAR,
      playing: true,
      position: 24 * RATE,
    });
  });

  test("a stop takes back the clicks to come and the play", async () => {
    const { transport } = await counting();
    await later(600);
    transport.stop();
    expect(clicksAt()).toEqual(BAR.slice(0, 2));
    expect(told.at(-1)).toMatchObject({ at: AFTER_BAR, playing: false });
  });

  test("a note held where it starts is heard from there, wherever that is moved", async () => {
    const { transport } = await counting(4);
    expect(asked()).toEqual(["on 2.02"]);
    transport.seek(16);
    expect(asked().slice(1)).toEqual(["release 2.02"]);
    transport.seek(6);
    expect(asked().slice(2)).toEqual(["release 2.02", "on 2.02"]);
  });

  test("the play told ahead goes on by itself once the count is over, and moves as any other", async () => {
    const { transport } = await counting();
    const { length } = told;
    await later(2100);
    expect(transport.state()).toMatchObject({ counting: false, playing: true });
    expect(told.length).toBe(length);
    transport.loop(0, 8);
    expect(told.at(-1)).toMatchObject({ loop: [0, 4 * RATE], playing: true });
    transport.seek(18);
    expect(told.at(-1)).toMatchObject({ playing: true, position: 9 * RATE });
  });
});
