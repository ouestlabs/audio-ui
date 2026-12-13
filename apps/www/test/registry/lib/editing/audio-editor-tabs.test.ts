import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import type { SoundSamples } from "@/engine/sound";
import {
  createSound,
  createSoundClipboard,
} from "@/registry/lib/editing/audio-editor-sound";
import {
  createSoundTabs,
  type TabOpening,
} from "@/registry/lib/editing/audio-editor-tabs";

const RATE = 8000;
/** A tone of a second at `level`, as two channels. */
const tone = (level = 0.5): SoundSamples => {
  const channel = Float32Array.from(
    { length: RATE },
    (_, index) => level * Math.sin(index / 3)
  );
  return { channels: [channel, channel.slice()], sampleRate: RATE };
};

// Each test keeps its tabs apart: the page's storage, Bun's own, starts empty.
beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  localStorage.clear();
});

/** Tabs whose sounds open `a.wav`, a tone at half scale, or what a tab opens with; the sounds made, by the name they are kept under. */
function tabsOf(keepAs?: string) {
  const made: string[] = [];
  const clipboard = createSoundClipboard();
  const tabs = createSoundTabs({
    create: ({
      keepAs: name,
      opening,
    }: {
      keepAs?: string;
      opening?: TabOpening;
    }) => {
      made.push(name ?? "");
      const sound = createSound({
        clipboard,
        context: () => null,
        name: opening?.name ?? "a.wav",
        script:
          opening && "script" in opening ? opening.script : "audio('a.wav')",
        sources: () => ({ "a.wav": tone() }),
      });
      if (opening && "file" in opening) {
        sound.open(opening);
      }
      return sound;
    },
    keepAs,
  });
  return { made, tabs };
}

describe("an audio editor's tabs", () => {
  it("make a tab's sound the first time it is asked for, and open, show, move and close tabs", () => {
    const { made, tabs } = tabsOf();
    expect(tabs.tabs().map(({ id }) => id)).toEqual(["1"]);
    expect(made).toEqual([]);
    expect(tabs.sound("1")).not.toBeNull();
    expect(made).toHaveLength(1);
    const second = tabs.open({ name: "Tone", script: "audio(1).osc()" });
    expect(tabs.shown()).toBe(second);
    expect(tabs.tabs().map(({ name }) => name)).toEqual(["a.wav", "Tone"]);
    // Its sound is made once it is asked for, opening what the tab opened with.
    expect(tabs.sound(second)?.document.text()).toBe("audio(1).osc()");
    expect(tabs.move(second, 0)).toBe(true);
    expect(tabs.tabs().map(({ id }) => id)).toEqual([second, "1"]);
    expect(tabs.show("1")).toBe(true);
    expect(tabs.show("9")).toBe(false);
    tabs.dispose();
  });

  it("close a tab so it can be opened again where it was, its sound as it was; closing the last opens an empty one", () => {
    const { tabs } = tabsOf();
    const first = tabs.sound("1");
    first?.document.add("gain(-3)");
    const second = tabs.open();
    tabs.show("1");
    expect(tabs.close("1")).toBe(true);
    expect(tabs.shown()).toBe(second);
    expect(tabs.closed()).toBe(1);
    expect(tabs.reopen()).toBe(true);
    expect(tabs.tabs().map(({ id }) => id)).toEqual(["1", second]);
    expect(tabs.shown()).toBe("1");
    expect(tabs.sound("1")).toBe(first);
    expect(first?.document.text()).toContain(".gain(-3)");
    tabs.close(second);
    tabs.close("1");
    expect(tabs.tabs()).toHaveLength(1);
    expect(tabs.tabs()[0]?.name).toBe("Untitled");
    expect(tabs.closed()).toBe(2);
    tabs.dispose();
  });

  it("play a tab on behind another, as audio.js's editor does, and mute one, its volume kept", () => {
    const { tabs } = tabsOf();
    const first = tabs.sound("1");
    if (!first) {
      throw new Error("no sound");
    }
    let paused = 0;
    first.player.pause = () => {
      paused += 1;
    };
    const second = tabs.open();
    tabs.sound(second);
    expect(tabs.shown()).toBe(second);
    // Shown another, the first plays on.
    expect(paused).toBe(0);
    expect(tabs.mute("1", true)).toBe(true);
    expect(first.player.muted).toBe(true);
    expect(tabs.sounding()).toEqual({ "1": "muted" });
    expect(tabs.agent.read()).toMatchObject({
      tabs: [{ id: "1", sounding: "muted" }, { id: second }],
    });
    tabs.mute("1", false);
    expect(tabs.sounding()).toEqual({});
    // Closed, it stops.
    tabs.close("1");
    expect(paused).toBe(1);
    expect(tabs.mute("9", true)).toBe(false);
    tabs.dispose();
  });

  it("keep the tabs between visits, each sound under a name of its own, the first under the editor's", () => {
    const { tabs } = tabsOf("editor");
    tabs.sound("1");
    const second = tabs.open({ name: "Tone", script: "audio(1).osc()" });
    tabs.sound(second);
    tabs.dispose();
    const again = tabsOf("editor");
    expect(again.tabs.tabs().map(({ id }) => id)).toEqual(["1", second]);
    expect(again.tabs.shown()).toBe(second);
    again.tabs.sound("1");
    again.tabs.sound(second);
    expect(again.made).toEqual(["editor", `editor-${second}`]);
    again.tabs.dispose();
  });

  it("are opened, shown, closed and reopened by an agent, by a tab's id or its name", () => {
    const { tabs } = tabsOf();
    tabs.sound("1");
    const origin = { reason: "test", source: "agent" } as const;
    expect(
      tabs.agent.call("open", ["audio(1).osc()", "Tone"], origin)
    ).toMatchObject({ ok: true });
    expect(tabs.agent.read()).toMatchObject({
      tabs: [
        { name: "a.wav", shown: false },
        { name: "Tone", shown: true },
      ],
    });
    expect(tabs.agent.call("show", ["a.wav"], origin)).toMatchObject({
      ok: true,
    });
    expect(tabs.shown()).toBe("1");
    expect(tabs.agent.call("close", ["Tone"], origin)).toMatchObject({
      ok: true,
    });
    expect(tabs.agent.call("close", ["nothing"], origin)).toMatchObject({
      ok: false,
    });
    expect(tabs.agent.call("reopen", [], origin)).toMatchObject({ ok: true });
    expect(tabs.tabs()).toHaveLength(2);
    tabs.dispose();
  });
});

describe("a clipboard the sounds share", () => {
  it("pastes a stretch copied from one sound into another, the file it opens going with it, renamed where the other has a file of that name", async () => {
    const clipboard = createSoundClipboard();
    const from = createSound({
      clipboard,
      context: () => null,
      script: "audio('a.wav')",
      sources: () => ({ "a.wav": tone(0.25) }),
    });
    const into = createSound({
      clipboard,
      context: () => null,
      script: "audio('a.wav')",
      sources: () => ({ "a.wav": tone(0.5) }),
    });
    await Promise.all([from.ready, into.ready]);
    from.copied({ ranges: [[0, 0.5]], track: null });
    expect(clipboard.get()?.script).toBe(
      "audio('a.wav').crop({ at: 0, d: 0.5 })"
    );
    into.ask(
      {
        at: [1],
        clip: { ranges: [[0, 0.5]], track: null },
        range: [1, 1],
        track: null,
        type: "paste",
      },
      "mouse"
    );
    // The other sound's a.wav is not the same file: the one pasted is kept as a-2.wav.
    expect(into.document.text()).toContain("insert(audio('a-2.wav').crop(");
    expect(into.files()).toContain("a-2.wav");
    const made = await into.run();
    expect(made?.duration).toBeCloseTo(1.5, 1);
    from.dispose();
    into.dispose();
  });

  it("pastes under the same name a file both sounds hold, the same samples", async () => {
    const clipboard = createSoundClipboard();
    const shared = tone(0.5);
    // Each sound is given the file anew, its channels the same.
    const sourcesOf = () => ({ "a.wav": { ...shared } });
    const from = createSound({
      clipboard,
      context: () => null,
      script: "audio('a.wav')",
      sources: sourcesOf,
    });
    const into = createSound({
      clipboard,
      context: () => null,
      script: "audio('a.wav')",
      sources: sourcesOf,
    });
    await Promise.all([from.ready, into.ready]);
    from.copied({ ranges: [[0, 0.5]], track: null });
    into.ask(
      {
        at: [1],
        clip: { ranges: [[0, 0.5]], track: null },
        range: [1, 1],
        track: null,
        type: "paste",
      },
      "mouse"
    );
    expect(into.document.text()).toContain("insert(audio('a.wav').crop(");
    expect(into.files()).not.toContain("a-2.wav");
    from.dispose();
    into.dispose();
  });
});
