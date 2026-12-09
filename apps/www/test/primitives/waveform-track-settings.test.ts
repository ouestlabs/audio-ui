import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import { waveform } from "@/registry/primitives/waveform/core.ts";
import type { WaveformEdit } from "@/registry/primitives/waveform/edits.ts";
import { laneRows, ROW_GAP } from "@/registry/primitives/waveform/paint.ts";
import {
  isAlone,
  layoutOfTracks,
  settingsRefused,
  soloed,
  spareOf,
  trackRows,
  withSettings,
} from "@/registry/primitives/waveform/track-settings.ts";
import { TRACK_HEAD } from "@/registry/primitives/waveform/tracks.ts";

const names = ["Chime", "Pan", "Bell"];

describe("the rows of the tracks", () => {
  it("share the height while nothing is set and they fit", () => {
    const layout = layoutOfTracks(names, {}, 0);
    expect(trackRows(400, layout)).toStrictEqual(laneRows(400, 3, TRACK_HEAD));
    expect(spareOf(400, layout)).toBe(0);
  });

  it("give a set height to its track, the rest shared, and scroll when they do not fit", () => {
    const layout = layoutOfTracks(names, { Pan: { height: 300 } }, 0);
    const rows = trackRows(400, layout);
    expect(rows[1]?.[1]).toBe(300);
    // Two shares of 40 px at least, over 300 px, three names and two gaps.
    const spare = 300 + 80 + 3 * TRACK_HEAD + 2 * ROW_GAP - 400;
    expect(spareOf(400, layout)).toBe(spare);
    const scrolled = trackRows(400, { ...layout, scroll: 1000 });
    expect(scrolled[0]?.[0]).toBe((rows[0]?.[0] ?? 0) - spare);
  });
});

describe("what is set of a track", () => {
  it("is refused when it is not a track's", () => {
    expect(settingsRefused({ muted: true, height: 60 })).toBeNull();
    expect(settingsRefused({ height: -1 })).toContain("pixels");
    expect(
      settingsRefused({ size: 3 } as unknown as { muted: boolean })
    ).toContain('no "size"');
  });

  it("leaves out what comes back to as it comes, and keeps a height in bounds", () => {
    const set = withSettings({}, "Pan", { height: 5000, muted: true });
    expect(set).toStrictEqual({ Pan: { height: 800, muted: true } });
    expect(withSettings(set, "Pan", { height: 0, muted: false })).toEqual({});
  });

  it("solos a track, and every one is heard when it is solo already", () => {
    const alone = soloed({}, names, "Pan");
    expect(alone).toStrictEqual({
      Bell: { muted: true },
      Chime: { muted: true },
    });
    expect(isAlone(alone, names, "Pan")).toBe(true);
    expect(soloed(alone, names, "Pan")).toStrictEqual({});
  });
});

const samples = () => new Float32Array(1000);
const tracks = names.map((name) => ({ channels: [samples()], name }));
const parts = names
  .map(
    (name) =>
      `<track-head value="${name}">${name}</track-head><track-mute value="${name}"/><track-solo value="${name}"/><track-lock value="${name}"/><track-foot value="${name}"/>`
  )
  .join("");
const markup = `<root aria-label="Song"><control>${parts}<input aria-label="Position"/></control></root>`;

function make(options: Record<string, unknown> = {}) {
  const asked: WaveformEdit[] = [];
  const changed: Record<string, unknown>[] = [];
  const view = mount(
    waveform,
    {
      duration: 100,
      editable: true,
      onEdit: (edit: WaveformEdit) => {
        asked.push(edit);
      },
      onTrackSettingsChange: (value: Record<string, unknown>) => {
        changed.push(value);
      },
      selectable: true,
      tracks,
      ...options,
    },
    markup
  );
  const part = (slot: string, value: string) =>
    document.querySelector<HTMLElement>(
      `[data-slot="waveform-${slot}"][value="${value}"], [data-slot="waveform-${slot}"][data-value="${value}"]`
    ) ??
    ([
      ...document.querySelectorAll<HTMLElement>(
        `[data-slot="waveform-${slot}"]`
      ),
    ][names.indexOf(value)] as HTMLElement);
  const control = document.querySelector<HTMLElement>(
    '[data-slot="waveform-control"]'
  ) as HTMLElement;
  control.getBoundingClientRect = () => new DOMRect(0, 0, 200, 300);
  return { asked, changed, part, view };
}

describe("the settings of each track on the waveform", () => {
  it("mute, solo and lock by their buttons, which say they are pressed", () => {
    const { changed, part, view } = make();
    try {
      part("track-mute", "Pan").click();
      expect(view.state.trackSettings).toStrictEqual({ Pan: { muted: true } });
      expect(part("track-mute", "Pan").getAttribute("aria-pressed")).toBe(
        "true"
      );
      part("track-solo", "Chime").click();
      expect(view.state.trackSettings).toStrictEqual({
        Bell: { muted: true },
        Pan: { muted: true },
      });
      expect(part("track-solo", "Chime").getAttribute("aria-pressed")).toBe(
        "true"
      );
      part("track-lock", "Bell").click();
      expect(view.state.trackSettings.Bell).toStrictEqual({
        locked: true,
        muted: true,
      });
      expect(changed).toHaveLength(3);
    } finally {
      view.unmount();
    }
  });

  it("leave a locked track out of the edits, and out of the keys' reach", () => {
    const { asked, view } = make();
    try {
      expect(view.state.track).toBe("Chime");
      view.api.updateTrack("Chime", { locked: true });
      // The edits went on to the next track not locked.
      expect(view.state.track).toBe("Pan");
      expect(() => view.api.setTrack("Chime")).toThrow("locked");
      view.api.setSelection([10, 20]);
      view.api.removeSelection();
      expect(asked.at(-1)?.track).toBe("Pan");
    } finally {
      view.unmount();
    }
  });

  it("leave the locked track while the settings are controlled, before they come back", () => {
    const { changed, view } = make({ trackSettings: {} });
    try {
      view.api.updateTrack("Chime", { locked: true });
      expect(changed).toStrictEqual([{ Chime: { locked: true } }]);
      expect(view.state.track).toBe("Pan");
    } finally {
      view.unmount();
    }
  });

  it("change a track's height by the keys on its foot, and give back its share on a double-click", () => {
    const { part, view } = make();
    try {
      const foot = part("track-foot", "Pan");
      const before = Number(foot.getAttribute("aria-valuenow"));
      foot.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key: "PageDown" })
      );
      const height = view.state.trackSettings.Pan?.height ?? 0;
      expect(height).toBeGreaterThan(before);
      expect(foot.getAttribute("aria-valuetext")).toBe(`${height} pixels`);
      foot.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
      expect(view.state.trackSettings).toStrictEqual({});
    } finally {
      view.unmount();
    }
  });

  it("are set and scrolled by an agent, which reads them", async () => {
    const { view } = make();
    try {
      const agent = createAgent();
      const act = (action: string, ...args: unknown[]) =>
        agent.act({ steps: [{ action, args, ref: "Song" }] });
      expect((await act("updateTrack", "Pan", { height: 400 })).ok).toBe(true);
      expect((await act("soloTrack", "Bell")).ok).toBe(true);
      expect((await act("scrollTracks", 50)).ok).toBe(true);
      const entry = agent
        .snapshot()
        .find((found) => found.label === "Song") as Record<string, unknown>;
      expect(entry).toMatchObject({
        trackScroll: 50,
        trackSettings: {
          Chime: { muted: true },
          Pan: { height: 400, muted: true },
        },
      });
      expect((await act("updateTrack", "Pan", { loud: 3 })).ok).toBe(false);
    } finally {
      view.unmount();
    }
  });
});
