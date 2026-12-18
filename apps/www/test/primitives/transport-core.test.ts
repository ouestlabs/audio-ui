import { describe, expect, it } from "bun:test";
import { checkServer, mount } from "@ui-sdk/core/testing";
import {
  createSilentPlayer,
  type TransportCountdown,
  transport,
} from "@/registry/primitives/transport/core.ts";
import { barsOfBeats, clock } from "@/registry/primitives/transport/time.ts";

const markup =
  '<root aria-label="Transport"><rewind/><play/><loop/><position/><time/><seek/></root>';

/** A transport over a silent player of 16 s at 120 BPM, which is 2 beats a second. */
function make(options: Record<string, unknown> = {}) {
  const player = createSilentPlayer(16);
  const view = mount(
    transport,
    { beatsPerBar: 4, player, tempo: 120, ...options },
    markup
  );
  const part = (name: string) =>
    view.root.querySelector<HTMLElement>(`[data-slot="transport-${name}"]`);
  const text = (name: string) => part(name)?.textContent;
  return { part, player, text, view };
}

describe("the transport primitive", () => {
  it("shows the position in bars and the time, from the player it is given", () => {
    const { player, text, view } = make();
    try {
      expect(text("position")).toBe("1.1.1");
      expect(text("time")).toBe("0:00 / 0:16");
      player.time = 5;
      // 5 s at 120 BPM is 10 beats: the third bar, its third beat.
      expect(text("position")).toBe("3.3.1");
      expect(text("time")).toBe("0:05 / 0:16");
    } finally {
      view.unmount();
    }
  });

  it("plays and pauses the player, and follows it", () => {
    const { part, player, view } = make();
    try {
      part("play")?.click();
      expect(player.playing).toBe(true);
      expect(view.state.playing).toBe(true);
      expect(part("play")?.getAttribute("aria-label")).toBe("Pause");
      part("play")?.click();
      expect(player.playing).toBe(false);
      expect(view.state.playing).toBe(false);
    } finally {
      view.unmount();
    }
  });

  it("goes to a time from its seek, and says where it is", () => {
    const { part, player, view } = make();
    try {
      const seek = part("seek") as HTMLInputElement;
      expect(seek.max).toBe("16");
      seek.value = "6";
      seek.dispatchEvent(new Event("input", { bubbles: true }));
      expect(player.time).toBe(6);
      expect(seek.getAttribute("aria-valuetext")).toBe("0:06 of 0:16");
      expect(seek.style.getPropertyValue("--transport-played")).toBe("37.5%");
      player.time = 12;
      expect(seek.style.getPropertyValue("--transport-played")).toBe("75%");
    } finally {
      view.unmount();
    }
  });

  it("switches its loop on and off from its button, and tells it", () => {
    const { part, view } = make({
      defaultLoop: { end: 8, on: false, start: 0 },
    });
    try {
      part("loop")?.click();
      expect(view.state.loop?.on).toBe(true);
      expect(part("loop")?.getAttribute("aria-pressed")).toBe("true");
      expect(view.changes.at(-1)).toMatchObject({
        key: "loop",
        reason: "press",
      });
    } finally {
      view.unmount();
    }
  });

  it("goes back to the start with Home", async () => {
    const { player, view } = make();
    try {
      player.time = 9;
      await view.keys("Tab", "Home");
      expect(player.time).toBe(0);
    } finally {
      view.unmount();
    }
  });

  it("wraps the position inside its loop while it plays", () => {
    const { player, view } = make({
      defaultLoop: { end: 8, on: true, start: 4 },
    });
    try {
      player.time = 2;
      player.play();
      // Beat 8 is 4 s in: passing it sends the player back to beat 4, which is 2 s.
      player.advance(2.5);
      expect(player.time).toBe(2);
    } finally {
      view.unmount();
    }
  });

  it("leaves the position alone when the loop is off", () => {
    const { player, view } = make({
      defaultLoop: { end: 8, on: false, start: 4 },
    });
    try {
      player.play();
      player.advance(6);
      expect(player.time).toBe(6);
    } finally {
      view.unmount();
    }
  });

  it("leaves its player alone until its root is in the page, as an instance a render made and threw away", () => {
    const player = createSilentPlayer(16);
    transport({
      defaultLoop: { end: 2, on: true, start: 0 },
      id: "never-shown",
      player,
      tempo: 120,
    });
    player.play();
    // Beat 2 is 1 s in: a transport in the page would send the player back to the start.
    player.advance(1.5);
    expect(player.time).toBe(1.5);
  });

  it("leaves its player alone once its root has left the page", () => {
    const { player, view } = make({
      defaultLoop: { end: 8, on: true, start: 4 },
    });
    view.unmount();
    player.time = 2;
    player.play();
    player.advance(2.5);
    expect(player.time).toBe(4.5);
  });

  it("renders on the server", () => {
    checkServer(transport, { player: createSilentPlayer(4) }, markup);
  });

  it("draws once with a player where there are no frames, as on a server", () => {
    const held = {
      cancel: globalThis.cancelAnimationFrame,
      request: globalThis.requestAnimationFrame,
    };
    Reflect.deleteProperty(globalThis, "cancelAnimationFrame");
    Reflect.deleteProperty(globalThis, "requestAnimationFrame");
    try {
      const { text, view } = make();
      expect(text("position")).toBe("1.1.1");
      view.unmount();
    } finally {
      globalThis.cancelAnimationFrame = held.cancel;
      globalThis.requestAnimationFrame = held.request;
    }
  });
});

describe("the transport's time", () => {
  it("names a position as bars, beats and sixteenths", () => {
    expect(barsOfBeats(0, 4)).toBe("1.1.1");
    expect(barsOfBeats(4, 4)).toBe("2.1.1");
    expect(barsOfBeats(5.25, 4)).toBe("2.2.2");
    expect(barsOfBeats(5, 3)).toBe("2.3.1");
  });

  it("says seconds as a player's clock", () => {
    expect(clock(0)).toBe("0:00");
    expect(clock(65)).toBe("1:05");
    expect(clock(Number.NaN)).toBe("0:00");
  });
});

describe("the transport's punch", () => {
  it("switches punch in and out from its buttons, and says it", () => {
    const changes: unknown[] = [];
    const player = createSilentPlayer(16);
    const view = mount(
      transport,
      {
        onPunchChange: (punch: unknown) => changes.push(punch),
        player,
      },
      '<root aria-label="Transport"><punch-in/><punch-out/></root>'
    );
    try {
      const button = (name: string) =>
        view.root.querySelector<HTMLElement>(`[data-slot="transport-${name}"]`);
      expect(button("punch-in")?.getAttribute("aria-pressed")).toBe("false");
      button("punch-in")?.click();
      button("punch-out")?.click();
      expect(view.state.punch).toStrictEqual({ in: true, out: true });
      expect(button("punch-out")?.getAttribute("aria-pressed")).toBe("true");
      expect(changes).toStrictEqual([
        { in: true, out: false },
        { in: true, out: true },
      ]);
    } finally {
      view.unmount();
    }
  });
});

describe("the transport's record button", () => {
  it("starts and stops recording, says it, and shows what the app holds", () => {
    const changes: unknown[] = [];
    const player = createSilentPlayer(16);
    const view = mount(
      transport,
      {
        onRecordingChange: (recording: unknown) => changes.push(recording),
        player,
      },
      '<root aria-label="Transport"><record/></root>'
    );
    try {
      const record = view.root.querySelector<HTMLElement>(
        '[data-slot="transport-record"]'
      );
      expect(record?.getAttribute("aria-label")).toBe("Record");
      expect(record?.getAttribute("aria-pressed")).toBe("false");
      record?.click();
      expect(view.state.recording).toBe(true);
      expect(record?.getAttribute("aria-pressed")).toBe("true");
      expect(view.root.hasAttribute("data-recording")).toBe(true);
      record?.click();
      expect(changes).toStrictEqual([true, false]);
    } finally {
      view.unmount();
    }
  });

  it("says Stop on play while it plays, given stops", () => {
    const player = createSilentPlayer(16);
    const view = mount(
      transport,
      { player, stops: true },
      '<root aria-label="Transport"><play/></root>'
    );
    try {
      const play = view.root.querySelector('[data-slot="transport-play"]');
      expect(play?.getAttribute("aria-label")).toBe("Play");
      (play as HTMLElement | null)?.click();
      expect(player.playing).toBe(true);
      expect(play?.getAttribute("aria-label")).toBe("Stop");
    } finally {
      view.unmount();
    }
  });

  it("blinks while the recording the caller holds waits to begin, and only then", () => {
    for (const recordWaiting of [true, false]) {
      const view = mount(
        transport,
        { player: createSilentPlayer(16), recording: true, recordWaiting },
        '<root aria-label="Transport"><record/></root>'
      );
      try {
        const record = view.root.querySelector(
          '[data-slot="transport-record"]'
        );
        expect(view.state.recordWaiting).toBe(recordWaiting);
        expect(record?.hasAttribute("data-record-waiting")).toBe(recordWaiting);
        expect(record?.getAttribute("aria-pressed")).toBe("true");
      } finally {
        view.unmount();
      }
    }
  });
});

describe("the transport's metronome switch", () => {
  it("switches the metronome on and off, says it, and shows what the app holds", () => {
    const changes: unknown[] = [];
    const player = createSilentPlayer(16);
    const view = mount(
      transport,
      {
        onMetronomeChange: (metronome: unknown) => changes.push(metronome),
        player,
      },
      '<root aria-label="Transport"><metronome/></root>'
    );
    try {
      const metronome = view.root.querySelector<HTMLElement>(
        '[data-slot="transport-metronome"]'
      );
      expect(metronome?.getAttribute("aria-label")).toBe("Metronome");
      expect(metronome?.getAttribute("aria-pressed")).toBe("false");
      metronome?.click();
      expect(view.state.metronome).toBe(true);
      expect(metronome?.getAttribute("aria-pressed")).toBe("true");
      expect(view.root.hasAttribute("data-metronome")).toBe(true);
      metronome?.click();
      expect(changes).toStrictEqual([true, false]);
    } finally {
      view.unmount();
    }
  });

  it("swings its needle a beat each way while it clicks, at an end on each beat", () => {
    // At 120 BPM, two beats a second.
    const player = createSilentPlayer(16);
    const view = mount(
      transport,
      { defaultMetronome: true, player, tempo: 120 },
      '<root aria-label="Transport"><metronome/></root>'
    );
    try {
      const metronome = view.root.querySelector<HTMLElement>(
        '[data-slot="transport-metronome"]'
      );
      const swing = () =>
        metronome?.style.getPropertyValue("--transport-swing");
      player.play();
      expect(swing()).toBe("0.0deg");
      player.advance(0.25);
      expect(swing()).toBe("-37.0deg");
      player.advance(0.25);
      expect(swing()).toBe("-74.0deg");
      player.advance(0.5);
      expect(swing()).toBe("0.0deg");
    } finally {
      view.unmount();
    }
  });

  it("swings on the metronome's beats an app counts: the eighths in 6/8", () => {
    const player = createSilentPlayer(16);
    const view = mount(
      transport,
      {
        defaultMetronome: true,
        metronomeBeats: (beats: number) => beats * 2,
        player,
        tempo: 120,
      },
      '<root aria-label="Transport"><metronome/></root>'
    );
    try {
      const metronome = view.root.querySelector<HTMLElement>(
        '[data-slot="transport-metronome"]'
      );
      player.play();
      // An eighth at 120 BPM is a quarter of a second: at its end, the needle is at the other end.
      player.advance(0.25);
      expect(metronome?.style.getPropertyValue("--transport-swing")).toBe(
        "-74.0deg"
      );
    } finally {
      view.unmount();
    }
  });
});

describe("the transport's automation arm", () => {
  it("switches the automation arm on and off, says it, and shows what the app holds", () => {
    const changes: unknown[] = [];
    const view = mount(
      transport,
      {
        onAutomationArmChange: (on: unknown) => changes.push(on),
        player: createSilentPlayer(16),
      },
      '<root aria-label="Transport"><automation-arm/></root>'
    );
    try {
      const arm = view.root.querySelector<HTMLElement>(
        '[data-slot="transport-automation-arm"]'
      );
      expect(arm?.getAttribute("aria-label")).toBe("Automation arm");
      expect(arm?.getAttribute("aria-pressed")).toBe("false");
      arm?.click();
      expect(view.state.automationArm).toBe(true);
      expect(arm?.getAttribute("aria-pressed")).toBe("true");
      expect(view.root.hasAttribute("data-automation-arm")).toBe(true);
      arm?.click();
      expect(changes).toStrictEqual([true, false]);
    } finally {
      view.unmount();
    }
  });
});

describe("the transport's count-in", () => {
  it("switches the count-in on and off, says it, and shows what the app holds", () => {
    const changes: unknown[] = [];
    const view = mount(
      transport,
      {
        onCountInChange: (countIn: unknown) => changes.push(countIn),
        player: createSilentPlayer(16),
      },
      '<root aria-label="Transport"><count-in/></root>'
    );
    try {
      const countIn = view.root.querySelector<HTMLElement>(
        '[data-slot="transport-count-in"]'
      );
      expect(countIn?.getAttribute("aria-label")).toBe("Count-in");
      expect(countIn?.getAttribute("aria-pressed")).toBe("false");
      countIn?.click();
      expect(view.state.countIn).toBe(true);
      expect(countIn?.getAttribute("aria-pressed")).toBe("true");
      expect(view.root.hasAttribute("data-count-in")).toBe(true);
      countIn?.click();
      expect(changes).toStrictEqual([true, false]);
    } finally {
      view.unmount();
    }
  });

  it("shows the beats left while it counts, its record button waiting, then the position", () => {
    let count: TransportCountdown | undefined;
    const player = createSilentPlayer(16);
    const view = mount(
      transport,
      { countdown: () => count, player },
      '<root aria-label="Transport"><record/><position/></root>'
    );
    try {
      const position = view.root.querySelector(
        '[data-slot="transport-position"]'
      );
      const record = view.root.querySelector('[data-slot="transport-record"]');
      expect(position?.textContent).toBe("1.1.1");
      // Two bars of four: the first beat of the first, then halfway through the fifth.
      count = { bar: 4, beats: 8, left: 8 };
      player.time = 0;
      expect(position?.textContent).toBe("-2.1");
      expect(view.state.counting).toBe(true);
      expect(view.root.hasAttribute("data-counting")).toBe(true);
      expect(record?.hasAttribute("data-counting")).toBe(true);
      count = { bar: 4, beats: 8, left: 3.5 };
      player.time = 0;
      expect(position?.textContent).toBe("-1.1");
      count = { bar: 4, beats: 8, left: 0 };
      player.time = 0;
      expect(position?.textContent).toBe("-1.4");
      count = undefined;
      player.time = 0;
      expect(position?.textContent).toBe("1.1.1");
      expect(record?.hasAttribute("data-counting")).toBe(false);
    } finally {
      view.unmount();
    }
  });

  it("stops a count-in from its play button, as a play", () => {
    let paused = 0;
    const player = {
      ...createSilentPlayer(16),
      pause: () => {
        paused += 1;
      },
    };
    const view = mount(
      transport,
      { countdown: () => ({ bar: 4, beats: 4, left: 2 }), player },
      '<root aria-label="Transport"><play/></root>'
    );
    try {
      view.root
        .querySelector<HTMLElement>('[data-slot="transport-play"]')
        ?.click();
      expect(paused).toBe(1);
    } finally {
      view.unmount();
    }
  });
});

describe("the transport over an app's own meter", () => {
  it("names the position and reads the time as the app says", () => {
    const player = createSilentPlayer(16);
    const view = mount(
      transport,
      {
        // A tempo of 60: a beat a second, and bars of three.
        beatsAt: (seconds: number) => seconds,
        nameOf: (beats: number) => barsOfBeats(beats, 3),
        player,
        secondsAt: (beats: number) => beats,
      },
      '<root aria-label="Transport"><position/></root>'
    );
    try {
      player.time = 4;
      expect(
        view.root.querySelector('[data-slot="transport-position"]')?.textContent
      ).toBe("2.2.1");
    } finally {
      view.unmount();
    }
  });
});
