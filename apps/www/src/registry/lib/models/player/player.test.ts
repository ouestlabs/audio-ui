import { describe, expect, it } from "bun:test";
import { createSilentPlayer, playerOf, positionOf } from ".";

/** An element that plays as audio.js's `<audio-sound>` says it: `time`, `playing`. */
class Sound extends EventTarget {
  duration = 8;
  playing = false;
  #time = 0;
  get time() {
    return this.#time;
  }
  set time(value: number) {
    this.#time = value;
    this.dispatchEvent(new Event("timeupdate"));
  }
  pause() {
    this.playing = false;
    this.dispatchEvent(new Event("pause"));
  }
  play() {
    this.playing = true;
    this.dispatchEvent(new Event("play"));
  }
}

/** An element that plays as a native `<audio>` does: `currentTime`, `paused`. */
class Media extends EventTarget {
  duration: number;
  paused = true;
  #currentTime = 0;
  constructor(duration = Number.NaN) {
    super();
    this.duration = duration;
  }
  get currentTime() {
    return this.#currentTime;
  }
  set currentTime(value: number) {
    this.#currentTime = value;
    this.dispatchEvent(new Event("seeked"));
  }
  pause() {
    this.paused = true;
    this.dispatchEvent(new Event("pause"));
  }
  play() {
    this.paused = false;
    this.dispatchEvent(new Event("play"));
    return Promise.resolve();
  }
}

describe("a player", () => {
  it("reads audio.js's <audio-sound>, and moves and plays it", () => {
    const element = new Sound();
    const player = playerOf(element);
    expect(player.playing).toBe(false);
    expect(player.duration).toBe(8);
    player.play();
    expect(player.playing).toBe(true);
    player.time = 3;
    expect(element.time).toBe(3);
    expect(player.time).toBe(3);
    player.pause();
    expect(player.playing).toBe(false);
  });

  it("reads a native media element the same way, its length unknown until it loads", () => {
    const element = new Media();
    const player = playerOf(element);
    expect(player.duration).toBe(0);
    expect(player.playing).toBe(false);
    player.play();
    expect(player.playing).toBe(true);
    player.time = 2;
    expect(element.currentTime).toBe(2);
  });

  it("tells a listener when the element's state changes, and stops when asked", () => {
    const element = new Sound();
    const player = playerOf(element);
    let told = 0;
    const stop = player.subscribe(() => {
      told += 1;
    });
    player.play();
    player.time = 1;
    expect(told).toBe(2);
    stop();
    player.pause();
    expect(told).toBe(2);
  });

  it("does not throw when playing is refused", async () => {
    const element = Object.assign(new EventTarget(), {
      currentTime: 0,
      duration: 4,
      paused: true,
      pause: () => undefined,
      play: () => Promise.reject(new Error("NotAllowedError")),
    });
    expect(() => playerOf(element).play()).not.toThrow();
    await Promise.resolve();
  });
});

describe("a silent player", () => {
  it("plays on a clock the caller steps, and stops at its end", () => {
    const player = createSilentPlayer(4);
    player.play();
    player.advance(1.5);
    expect(player.time).toBe(1.5);
    player.advance(10);
    expect(player.time).toBe(4);
    expect(player.playing).toBe(false);
  });

  it("does not move while it is paused, and keeps its time within its length", () => {
    const player = createSilentPlayer(4);
    player.advance(1);
    expect(player.time).toBe(0);
    player.time = 99;
    expect(player.time).toBe(4);
    player.time = -3;
    expect(player.time).toBe(0);
  });
});

describe("a player's live position", () => {
  it("reads where the player is, and tells when it moves", () => {
    const player = createSilentPlayer(10);
    const position = positionOf(player);
    let told = 0;
    const stop = position.subscribe(() => {
      told += 1;
    });
    player.time = 4;
    expect(position.getSnapshot()).toBe(4);
    expect(told).toBeGreaterThan(0);
    const before = told;
    stop();
    player.time = 6;
    expect(told).toBe(before);
  });
});

describe("a player muted", () => {
  it("mutes its element, its volume kept, and tells it", () => {
    class Muted extends Sound {
      #muted = false;
      get muted() {
        return this.#muted;
      }
      set muted(on: boolean) {
        this.#muted = on;
        this.dispatchEvent(new Event("volumechange"));
      }
    }
    const element = new Muted();
    const player = playerOf(element);
    let told = 0;
    const stop = player.subscribe(() => {
      told += 1;
    });
    expect(player.muted).toBe(false);
    player.muted = true;
    expect(element.muted).toBe(true);
    expect(player.muted).toBe(true);
    expect(told).toBe(1);
    stop();
  });
});
