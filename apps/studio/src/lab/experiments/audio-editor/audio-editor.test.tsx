import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { getAgent, setAllow } from "@/lab/agent/bridge";
import { audioEditor } from "@/lab/experiments/audio-editor";
import { AudioEditorBench } from "@/lab/experiments/audio-editor/audio-editor.bench";
import { fakeAudio } from "@/lab/experiments/fake-audio";
import type { Settings } from "@/lab/types";

let audio: ReturnType<typeof fakeAudio>;
beforeEach(() => {
  audio = fakeAudio();
  setAllow(() => true);
});
afterEach(() => {
  cleanup();
  setAllow(() => false);
  audio.remove();
});

const onChange = () => true;
const LONG = { timeout: 20_000 };

/** The bench once audio.js has made its sound, drawn. */
async function bench(settings: Settings = {}) {
  const view = render(
    <AudioEditorBench onChange={onChange} settings={settings} />
  );
  await waitFor(
    () =>
      expect(
        view.container.querySelector('[data-slot="waveform"]')
      ).not.toBeNull(),
    LONG
  );
  return view;
}

/** An agent's steps, as the studio runs them. */
const agentActs = (
  ...steps: { action: string; args?: unknown[]; ref: string }[]
) => act(async () => await getAgent().act({ steps }));

/** The steps of the script, as the strip under the sound writes them. */
const strip = () =>
  within(screen.getByRole("list", { name: "Script" }))
    .getAllByRole("button")
    .map(({ textContent }) => textContent);

describe("the audio editor, over a sound audio.js makes", () => {
  it("draws the transport with its parts, over the sound made", async () => {
    await bench();
    expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Back to the start" })
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Loop" })).toBeTruthy();
    expect(screen.getByLabelText("Position in time")).toBeTruthy();
  });

  it("goes to a time from its seek, and says where in bars and in time", async () => {
    await bench();
    const seek = screen.getByLabelText("Position in time") as HTMLInputElement;
    fireEvent.input(seek, { target: { value: "4" } });
    expect(screen.getByLabelText("Position").textContent).toBe("3.1.1");
    expect(screen.getByLabelText("Time").textContent).toContain("0:04 / ");
  });

  it("switches its loop on", async () => {
    await bench();
    const loop = screen.getByRole("button", { name: "Loop" });
    expect(loop.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(loop);
    expect(loop.getAttribute("aria-pressed")).toBe("true");
  });

  it("writes an agent's calls as steps of the script, which undo takes back", async () => {
    await bench();
    expect(screen.queryByRole("list", { name: "Script" })).toBeNull();
    await agentActs(
      { action: "add", args: ["trim(-40)"], ref: "Script" },
      { action: "add", args: ["gain(-3)"], ref: "Script" }
    );
    expect(strip()).toEqual([".trim(-40)", ".gain(-3)"]);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(strip()).toEqual([".trim(-40)"]);
    fireEvent.click(screen.getByRole("button", { name: "Redo" }));
    expect(strip()).toEqual([".trim(-40)", ".gain(-3)"]);
  });

  it("says what audio.js could not make, until the script is one it makes", async () => {
    await bench();
    await agentActs({ action: "add", args: ["fadeout(2)"], ref: "Script" });
    // A yes or no: an element a wait refuses would be written out whole at each try.
    const refused = () =>
      screen.queryByText("audio.js has no fadeout().") !== null;
    await waitFor(() => expect(refused()).toBe(true), LONG);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(refused()).toBe(false), LONG);
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("the audio editor in %s", (_, settings) => {
  it("records from its own record button, after play, and from no other in the bar", async () => {
    await bench(settings);
    const records = screen.getAllByRole("button", { name: "Record" });
    expect(records).toHaveLength(1);
    const transport = records[0]?.closest('[data-slot="transport"]');
    expect(transport).not.toBeNull();
    const names = [...(transport?.querySelectorAll("button") ?? [])].map(
      (button) => button.getAttribute("aria-label")
    );
    expect(names.indexOf("Record")).toBe(names.indexOf("Play") + 1);
  });

  it("draws the sound on the GPU, the wave's canvas asked for WebGL", async () => {
    const asked = new Set<string | null>();
    const before = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string
    ) {
      if (kind === "webgl2") {
        asked.add(this.getAttribute("data-slot"));
      }
      return null;
    } as typeof before;
    try {
      await bench(settings);
      await waitFor(() => expect(asked.has("waveform-wave")).toBe(true), LONG);
    } finally {
      HTMLCanvasElement.prototype.getContext = before;
    }
  });

  it("draws the loop's region over the sound while the loop is on", async () => {
    const { container } = await bench(settings);
    const regions = () =>
      container.querySelectorAll('[data-slot="waveform-region"]').length;
    expect(regions()).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: "Loop" }));
    await waitFor(() => expect(regions()).toBe(1), LONG);
    fireEvent.click(screen.getByRole("button", { name: "Loop" }));
    await waitFor(() => expect(regions()).toBe(0), LONG);
  });

  it("makes an agent's edit of the waveform a step of the script", async () => {
    await bench(settings);
    await agentActs(
      { action: "setSelection", args: [[2, 4]], ref: "Song" },
      { action: "gain", args: [-6], ref: "Song" }
    );
    expect(strip()).toEqual([".gain(-6, { at: 2, d: 2 })"]);
    await agentActs({ action: "point", args: [0], ref: "Steps" });
    expect(
      screen
        .getByRole("button", { name: ".gain(-6, { at: 2, d: 2 })" })
        .getAttribute("aria-pressed")
    ).toBe("true");
  });
});

describe("the audio editor's code", () => {
  it("is the registry's sound, with only what the settings change", () => {
    const code = audioEditor.code({});
    expect(code).toContain("const sound = createSound({");
    expect(code).toContain("script: \"audio('chime.wav')\"");
    expect(code).toContain("<HistoryButtons history={script.history} />");
    expect(code).toContain("withoutLine(made)");
    for (const left of ["handpan", "scrubBy", "auditionBy", "view=", "Look"]) {
      expect(code).not.toContain(left);
    }
  });

  it("follows the settings", () => {
    const code = audioEditor.code({
      "audition.off": true,
      gainLine: true,
      "guides.every": true,
      markers: true,
      "scrub.tape": true,
      tracks: true,
      "view.spectrogram": true,
    });
    expect(code).toContain("const Handpan = audio('handpan.wav')");
    expect(code).toContain('sound.scrubBy("tape");');
    expect(code).toContain("sound.auditionBy(false);");
    expect(code).toContain('sound.guides.by("every");');
    expect(code).toContain("onMarkersChange={sound.mark}");
    expect(code).toContain('view="spectrogram"');
    expect(code).not.toContain("withoutLine");
  });

  it("is each framework's own", () => {
    expect(audioEditor.code({ vue: true })).toContain("<Waveform.Root");
    expect(audioEditor.code({ web: true })).toContain(
      'document.querySelector("audio-ui-waveform")'
    );
  });
});
