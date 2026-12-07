import { afterEach, describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/vue/agent";
import { type App, createApp, h } from "vue";
import { PianoRoll } from ".";

const agent = createAgent();

const notes = [{ id: "a", length: 1, pitch: 60, start: 0 }];

let refuse = false;
const changes: { count: number; source?: string }[] = [];
const record = (
  value: unknown[],
  details: { cancel: () => void; source?: string }
) => {
  changes.push({ count: value.length, source: details.source });
  if (refuse) {
    details.cancel();
  }
};

let app: App | undefined;
let host: HTMLElement | undefined;

async function show() {
  host = document.createElement("div");
  document.body.append(host);
  app = createApp({
    render: () =>
      h(PianoRoll, {
        "aria-label": "Melody",
        defaultValue: notes,
        duration: 8,
        onValueChange: record,
      }),
  });
  app.mount(host);
  await new Promise((resolve) => setTimeout(resolve, 80));
}

afterEach(() => {
  app?.unmount();
  host?.remove();
  refuse = false;
  changes.length = 0;
});

const melody = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Melody");

const valueOf = () =>
  (melody()?.value ?? []) as {
    length: number;
    pitch: number;
    start: number;
  }[];

const run = (args: unknown[]) =>
  agent.act({ steps: [{ action: "setValue", args, ref: "Melody" }] });

describe("the piano roll in Vue, as an agent sees it", () => {
  it("is one named control that reads its notes and its selection", async () => {
    await show();
    expect(melody()).toMatchObject({
      component: "piano-roll",
      selection: [],
      value: notes,
    });
  });

  it("names every entry it adds to the page", async () => {
    await show();
    for (const entry of agent
      .snapshot()
      .filter((each) => each.offPage !== true)) {
      expect(entry.label, `${entry.component} ${entry.ref}`).toBeTruthy();
    }
  });

  it("replaces the notes, and the app sees it as the agent's", async () => {
    await show();
    const result = await run([
      [...notes, { id: "b", length: 1, pitch: 64, start: 2 }],
    ]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(valueOf()).toHaveLength(2);
    expect(changes).toStrictEqual([{ count: 2, source: "agent" }]);
  });

  it("keeps the notes it is given on the roll", async () => {
    await show();
    await run([[{ id: "z", length: 99, pitch: 200, start: 50 }]]);
    const [note] = valueOf();
    expect(note?.pitch).toBe(72);
    expect(note?.start).toBeGreaterThanOrEqual(0);
    expect((note?.start ?? 0) + (note?.length ?? 0)).toBeLessThanOrEqual(8);
  });

  it("brings the app's refusal back, and keeps the notes", async () => {
    refuse = true;
    await show();
    const result = await run([[]]);
    expect(result.ok).toBe(false);
    expect(melody()?.value).toStrictEqual(notes);
  });
});
