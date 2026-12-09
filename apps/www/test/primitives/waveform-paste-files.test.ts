import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import { waveform } from "@/registry/primitives/waveform/core.ts";
import {
  describeEdit,
  type WaveformEdit,
} from "@/registry/primitives/waveform/edits.ts";

function make(options: Record<string, unknown> = {}) {
  const asked: WaveformEdit[] = [];
  const view = mount(
    waveform,
    {
      channels: [new Float32Array(1000)],
      duration: 100,
      editable: true,
      onEdit: (edit: WaveformEdit) => {
        asked.push(edit);
      },
      selectable: true,
      ...options,
    },
    '<root aria-label="Song"><control><wave/><input aria-label="Position"/></control></root>'
  );
  const root = document.querySelector('[aria-label="Song"]') as HTMLElement;
  /** A paste from the system holding `files`. */
  const paste = (files: File[]) => {
    const event = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", { value: { files } });
    root.dispatchEvent(event);
    return event;
  };
  return { asked, paste, view };
}

describe("a sound pasted from the system", () => {
  it("is put in at the first range selected, as a file the app reads from its URL", () => {
    const { asked, paste, view } = make({ defaultSelection: [20, 30] });
    try {
      const event = paste([
        new File(["x"], "notes.txt", { type: "text/plain" }),
        new File(["RIFF"], "kick.wav", { type: "audio/wav" }),
      ]);
      expect(event.defaultPrevented).toBe(true);
      const edit = asked.at(-1) as Extract<WaveformEdit, { type: "insert" }>;
      expect(edit).toMatchObject({
        name: "kick.wav",
        range: [20, 20],
        track: null,
        type: "insert",
      });
      expect(edit.source.startsWith("blob:")).toBe(true);
      expect(describeEdit(edit, String)).toBe("Pasted kick.wav");
    } finally {
      view.unmount();
    }
  });

  it("is left to the page when it holds no sound, or the sound is not editable", () => {
    const { asked, paste, view } = make({ editable: false });
    try {
      expect(
        paste([new File(["x"], "a.wav", { type: "audio/wav" })])
          .defaultPrevented
      ).toBe(false);
      expect(asked).toEqual([]);
    } finally {
      view.unmount();
    }
    const other = make();
    try {
      expect(
        other.paste([new File(["x"], "a.txt", { type: "text/plain" })])
          .defaultPrevented
      ).toBe(false);
    } finally {
      other.view.unmount();
    }
  });

  it("is put in by an agent from its URL, at a time", async () => {
    const { asked, view } = make();
    try {
      await createAgent().act({
        steps: [
          {
            action: "insertAudio",
            args: ["/sounds/kick.wav", 12],
            ref: "Song",
          },
        ],
      });
      expect(asked.at(-1)).toMatchObject({
        name: "kick.wav",
        range: [12, 12],
        source: "/sounds/kick.wav",
        type: "insert",
      });
    } finally {
      view.unmount();
    }
  });
});
