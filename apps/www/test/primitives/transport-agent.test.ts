import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import {
  createSilentPlayer,
  transport,
} from "@/registry/primitives/transport/core.ts";

const markup =
  '<root aria-label="Transport"><rewind/><play/><loop/><position/><time/><seek/></root>';

/** A transport over a silent player of 16 s, and an agent on its page. */
function make() {
  const player = createSilentPlayer(16);
  const view = mount(
    transport,
    { defaultLoop: { end: 8, on: false, start: 4 }, player, tempo: 120 },
    markup
  );
  const agent = createAgent();
  const entry = () =>
    agent.snapshot().find((found) => found.label === "Transport") as
      | Record<string, unknown>
      | undefined;
  const act = (action: string, ...args: unknown[]) =>
    agent.act({ steps: [{ action, args, ref: "Transport" }] });
  return { act, entry, player, view };
}

describe("an agent on the transport", () => {
  it("plays, pauses, seeks and goes back to the start", async () => {
    const { act, entry, player, view } = make();
    try {
      await act("play");
      expect(player.playing).toBe(true);
      expect(entry()?.playing).toBe(true);
      await act("pause");
      expect(player.playing).toBe(false);
      await act("seek", 6);
      expect(player.time).toBe(6);
      await act("rewind");
      expect(player.time).toBe(0);
    } finally {
      view.unmount();
    }
  });

  it("reads where it is, in seconds and in bars, a few times a second while it plays", async () => {
    const { act, entry, player, view } = make();
    try {
      expect(entry()).toMatchObject({ position: "1.1.1", time: 0 });
      await act("seek", 3.25);
      // 120 beats a minute: 3.25 s is beat 6.5, bar 2, beat 3, its third sixteenth.
      expect(entry()).toMatchObject({ position: "2.3.3", time: 3.25 });
      await act("play");
      player.advance(1);
      player.advance(1);
      // Read once a quarter of a second at most while it plays.
      expect(entry()?.time).toBe(3.25);
      await act("pause");
      expect(entry()?.time).toBe(5.25);
    } finally {
      view.unmount();
    }
  });

  it("sets its loop, in beats, and switches it on", async () => {
    const { act, entry, view } = make();
    try {
      await act("setLoop", [8, 12]);
      await act("toggleLoop");
      expect(entry()?.loop).toStrictEqual({ end: 12, on: true, start: 8 });
      expect((await act("setLoop", [3, 1])).error?.message).toContain("beats");
    } finally {
      view.unmount();
    }
  });
});
