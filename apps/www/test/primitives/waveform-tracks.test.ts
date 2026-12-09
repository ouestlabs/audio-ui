import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import { waveform } from "@/registry/primitives/waveform/core.ts";
import { laneRows } from "@/registry/primitives/waveform/paint.ts";
import {
  mixed,
  TRACK_HEAD,
  trackAt,
} from "@/registry/primitives/waveform/tracks.ts";

describe("a track's row", () => {
  it("draws its channels averaged, made once", () => {
    const channels = [
      [1, 0, 1],
      [0, 0.5],
    ];
    expect([...Array.from(mixed(channels))]).toStrictEqual([0.5, 0.25, 0.5]);
    expect(mixed(channels)).toBe(mixed(channels));
    const one = [[1, 2]];
    expect(mixed(one)).toBe(one[0] as number[]);
  });

  it("is under its name, and both are its band", () => {
    const rows = laneRows(2 * (100 + TRACK_HEAD) + 4, 2, TRACK_HEAD);
    expect(rows).toStrictEqual([
      [22, 100],
      [148, 100],
    ]);
    expect(trackAt(0, rows)).toBe(0);
    expect(trackAt(124, rows)).toBe(0);
    expect(trackAt(127, rows)).toBe(1);
    expect(trackAt(248, rows)).toBe(1);
  });
});

const samples = () => new Float32Array(1000);
const tracks = [
  { channels: [samples(), samples()], cues: [10, 20, 30], name: "Chime" },
  { channels: [samples()], cues: [12, 50], name: "Pan" },
];
const markup =
  '<root aria-label="Song"><control><gaps/><selection/><cues/><snap/><track-head value="Chime">Chime</track-head><track-head value="Pan">Pan</track-head><input aria-label="Position"/></control></root>';

/** Two tracks of 100 seconds over 200 px, each row 100 px high. */
function make(options: Record<string, unknown> = {}) {
  const went: { name: string; reason: string }[] = [];
  const view = mount(
    waveform,
    {
      cues: [99],
      duration: 100,
      onTrackChange: (name: string, { reason }: { reason: string }) => {
        went.push({ name, reason });
      },
      selectable: true,
      tracks,
      ...options,
    },
    markup
  );
  const control = document.querySelector<HTMLElement>(
    '[data-slot="waveform-control"]'
  );
  if (control) {
    control.getBoundingClientRect = () => new DOMRect(0, 0, 200, 248);
  }
  const send = (type: string, clientX: number, clientY: number, init = {}) =>
    control?.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        cancelable: true,
        clientX,
        clientY,
        pointerId: 1,
        pointerType: "mouse",
        ...init,
      })
    );
  const press = (x: number, y: number) => {
    send("pointerdown", x, y);
    send("pointerup", x, y);
  };
  const style = (slot: string) =>
    document.querySelector<HTMLElement>(`[data-slot="waveform-${slot}"]`)
      ?.style;
  return { press, send, style, view, went };
}

describe("several tracks", () => {
  it("edit the first until another is", () => {
    const { view } = make();
    try {
      expect(view.state.track).toBe("Chime");
      expect(view.state.trackNames).toStrictEqual(["Chime", "Pan"]);
      expect(view.state.channels).toHaveLength(2);
    } finally {
      view.unmount();
    }
  });

  it("change the one edited by a press in its band, where the caret goes, nothing left selected", () => {
    const { press, style, view, went } = make({ defaultSelection: [10, 20] });
    try {
      press(100, 60);
      expect(went).toStrictEqual([]);
      view.api.setSelection([10, 20]);
      const before = style("selection")?.top;
      // 12 s is a cue of the second track alone: a press 0.5 s off goes onto it.
      press(25, 200);
      expect(went).toStrictEqual([{ name: "Pan", reason: "press" }]);
      expect(view.state).toMatchObject({
        selection: null,
        track: "Pan",
        value: 12,
      });
      view.api.setSelection([12, 50]);
      expect(style("selection")?.top).not.toBe(before);
    } finally {
      view.unmount();
    }
  });

  it("read the cues of the track pointed at, and draw them in it", () => {
    const { send, style, view } = make();
    try {
      const held = { ctrlKey: true, metaKey: true };
      send("pointermove", 100, 60, held);
      expect(view.state.aim).toMatchObject({ channel: 0, cues: [10, 20, 30] });
      const first = style("cues")?.top;
      send("pointermove", 100, 200, held);
      expect(view.state.aim).toMatchObject({
        channel: 1,
        cue: 50,
        cues: [12, 50],
      });
      expect(style("cues")?.top).not.toBe(first);
      expect(view.state.track).toBe("Chime");
    } finally {
      view.unmount();
    }
  });

  it("are named by buttons that edit them, and gone through up and down", async () => {
    const { view, went } = make();
    try {
      const [chime, pan] = [
        ...document.querySelectorAll<HTMLButtonElement>(
          '[data-slot="waveform-track-head"]'
        ),
      ];
      expect(chime?.getAttribute("aria-pressed")).toBe("true");
      pan?.click();
      expect(view.state.track).toBe("Pan");
      expect(pan?.getAttribute("aria-pressed")).toBe("true");
      expect(chime?.getAttribute("aria-pressed")).toBe("false");
      document
        .querySelector<HTMLElement>('[data-slot="waveform-input"]')
        ?.focus();
      await view.keys("ArrowUp");
      expect(view.state.track).toBe("Chime");
      await view.keys("ArrowUp");
      expect(view.state).toMatchObject({ track: "Chime", value: 0 });
      expect(went.map(({ reason }) => reason)).toStrictEqual([
        "press",
        "keyboard",
      ]);
    } finally {
      view.unmount();
    }
  });

  it("stay on the one edited when an app refuses", () => {
    const { press, view } = make({
      defaultSelection: [10, 20],
      onTrackChange: (_name: string, details: { cancel: () => void }) =>
        details.cancel(),
    });
    try {
      view.api.setTrack("Pan");
      expect(view.state).toMatchObject({
        selection: [10, 20],
        track: "Chime",
      });
      press(25, 200);
      expect(view.state.track).toBe("Chime");
    } finally {
      view.unmount();
    }
  });

  it("are an agent's to read and to change", async () => {
    const { view } = make();
    const agent = createAgent();
    const entry = () =>
      agent.snapshot().find((found) => found.label === "Song") as
        | Record<string, unknown>
        | undefined;
    const act = (action: string, ...args: unknown[]) =>
      agent.act({ steps: [{ action, args, ref: "Song" }] });
    try {
      expect(entry()).toMatchObject({
        track: "Chime",
        trackNames: ["Chime", "Pan"],
      });
      expect((await act("setTrack", "Pan")).ok).toBe(true);
      await act("selectFragment", 30);
      expect(entry()).toMatchObject({ selection: [12, 50], track: "Pan" });
      const missing = await act("setTrack", "Bass");
      expect(missing.ok).toBe(false);
      expect(JSON.stringify(missing)).toContain("Chime, Pan");
    } finally {
      view.unmount();
    }
  });
});
