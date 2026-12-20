import { describe, expect, it } from "bun:test";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { Suspense } from "react";
import { experiments } from "@/lab/experiments";
import { wait } from "@/lab/lib/wait";
import type { Experiment, Settings } from "@/lab/types";

const agent = createAgent();

/** The bench drawn: the audio editor once audio.js has made its sound, its waveform on the page. */
async function settle(id: string) {
  await act(async () => {
    await wait(5);
  });
  if (id === "audio-editor") {
    await waitFor(() =>
      expect(seen().some(({ label }) => label === "Song")).toBe(true)
    );
  }
}

const noChange = () => true;

function mount({ Bench }: Experiment, settings: Settings) {
  const page = (shown: Settings) => (
    <Suspense>
      <Bench onChange={noChange} settings={shown} />
    </Suspense>
  );
  const view = render(page(settings));
  return (next: Settings) => {
    view.rerender(page(next));
  };
}

const seen = () =>
  agent
    .snapshot()
    .filter((entry) => entry.offPage !== true)
    .map(({ component, items, label, page, value, visible }) => ({
      component,
      items: Array.isArray(items) ? items.map((item) => item.label) : undefined,
      label,
      page,
      value,
      visible,
    }))
    .toSorted((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));

// Loads each bench first, so its lazy part resolves at once when it renders.
await Promise.all(
  experiments.map(
    (item) => import(`@/lab/experiments/${item.id}/${item.id}.bench`)
  )
);

const cases = experiments.flatMap((experiment) =>
  experiment.controls.map(({ key }) => ({ experiment, id: experiment.id, key }))
);

describe("a bench whose setting turns on while it is shown", () => {
  for (const { experiment, id, key } of cases) {
    it(`reads the same as one that starts with it: ${id}, ${key}`, async () => {
      mount(experiment, { [key]: true });
      await settle(id);
      const fresh = seen();
      cleanup();
      const change = mount(experiment, {});
      await settle(id);
      change({ [key]: true });
      await settle(id);
      expect(seen()).toStrictEqual(fresh);
    });
  }
});

describe("the experiments", () => {
  it("are every folder of lab/experiments", async () => {
    const folders = await Array.fromAsync(
      new Bun.Glob("*/index.tsx").scan(
        `${import.meta.dir}/../src/lab/experiments`
      )
    );
    expect(
      experiments.map((item) => `${item.id}/index.tsx`).toSorted()
    ).toStrictEqual(folders.toSorted());
  });
});
