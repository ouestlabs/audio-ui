import { describe, expect, it } from "bun:test";
import { act, fireEvent, render } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { useState } from "react";
import {
  type Settings,
  SettingsPanel,
  type SettingsValues,
} from "@/registry/bases/audio-ui/elements/settings-panel";

const SETTINGS = {
  cutoff: { defaultValue: 2000, max: 8000, min: 20, type: "slider" },
  bypass: { type: "switch" },
  rule: { type: "separator" },
  lfo: {
    settings: {
      lfoRate: { defaultValue: 2, max: 10, min: 0, step: 0.5, type: "slider" },
      shape: {
        options: [
          { label: "Sine", value: "sine" },
          { label: "Square", value: "square" },
        ],
        type: "choice",
      },
    },
    type: "folder",
  },
} as const satisfies Settings;

describe("SettingsPanel", () => {
  it("draws a field per entry, named from its key, its values flat and typed", () => {
    const heard: [string, unknown][] = [];
    const committed: SettingsValues<typeof SETTINGS>[] = [];
    const hear = (key: string, value: unknown) => {
      heard.push([key, value]);
    };
    const keep = (
      _key: string,
      _value: unknown,
      values: SettingsValues<typeof SETTINGS>
    ) => {
      committed.push(values);
    };
    const { getByRole } = render(
      <SettingsPanel
        onValueChange={hear}
        onValueCommit={keep}
        settings={SETTINGS}
      />
    );
    expect(getByRole("slider", { name: "Lfo rate" })).toBeDefined();
    fireEvent.click(getByRole("switch", { name: "Bypass" }));
    expect(heard).toEqual([["bypass", true]]);
    fireEvent.click(getByRole("radio", { name: "Square" }));
    expect(heard.at(-1)).toEqual(["shape", "square"]);
    expect(committed.at(-1)).toEqual({
      bypass: true,
      cutoff: 2000,
      lfoRate: 2,
      shape: "square",
    });
  });

  it("takes the values held outside over its own", () => {
    const { getByRole } = render(
      <SettingsPanel settings={SETTINGS} values={{ shape: "square" }} />
    );
    expect(
      getByRole("radio", { name: "Square" }).getAttribute("aria-checked")
    ).toBe("true");
  });

  it("keeps a value held outside until its owner takes the change", () => {
    const heard: [string, unknown][] = [];
    const hear = (key: string, value: unknown) => {
      heard.push([key, value]);
    };
    const { getByRole } = render(
      <SettingsPanel
        onValueChange={hear}
        settings={SETTINGS}
        values={{ cutoff: 1000 }}
      />
    );
    const cutoff = getByRole("slider", { name: "Cutoff" });
    fireEvent.keyDown(cutoff, { key: "ArrowRight" });
    expect(heard).toEqual([["cutoff", 1001]]);
    expect((cutoff as HTMLInputElement).value).toBe("1000");
  });

  it("draws a change in its own field alone, its own values or its owner's", () => {
    const drawn = { a: 0, b: 0 };
    const twoSliders = {
      a: {
        format: (value: number) => {
          drawn.a += 1;
          return String(value);
        },
        type: "slider",
      },
      b: {
        format: (value: number) => {
          drawn.b += 1;
          return String(value);
        },
        type: "slider",
      },
    } as const satisfies Settings;
    const Held = () => {
      const [values, setValues] = useState({ a: 10, b: 20 });
      const take = (_key: string, _value: unknown, next: typeof values) =>
        setValues(next);
      return (
        <SettingsPanel
          onValueChange={take}
          settings={twoSliders}
          values={values}
        />
      );
    };
    for (const panel of [
      <SettingsPanel key="own" settings={twoSliders} />,
      <Held key="held" />,
    ]) {
      const { getByRole, unmount } = render(panel);
      const a = getByRole("slider", { name: "A" });
      const before = { ...drawn };
      fireEvent.keyDown(a, { key: "ArrowRight" });
      fireEvent.keyDown(a, { key: "ArrowRight" });
      expect(drawn.a).toBeGreaterThan(before.a);
      expect(drawn.b).toBe(before.b);
      unmount();
    }
  });

  it("closes a folder by its name", async () => {
    const { getByRole, queryByRole } = render(
      <SettingsPanel settings={SETTINGS} />
    );
    const folder = getByRole("button", { name: "Lfo" });
    expect(folder.getAttribute("aria-expanded")).toBe("true");
    await act(async () => fireEvent.click(folder));
    expect(folder.getAttribute("aria-expanded")).toBe("false");
    expect(queryByRole("slider", { name: "Lfo rate" })).toBeNull();
  });

  it("lets an agent set a field by its name, within its folder", async () => {
    const heard: [string, unknown][] = [];
    const hear = (key: string, value: unknown) => {
      heard.push([key, value]);
    };
    render(<SettingsPanel onValueCommit={hear} settings={SETTINGS} />);
    const agent = createAgent();
    // As on a page: React renders the held value before the agent reads it back, which inside act() it would not.
    const scope = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const acting = scope.IS_REACT_ACT_ENVIRONMENT;
    scope.IS_REACT_ACT_ENVIRONMENT = false;
    try {
      const done = await agent.act({
        steps: [
          { action: "setValue", args: ["Square"], ref: "Lfo > Shape" },
          { action: "setChecked", args: [true], ref: "Bypass" },
        ],
      });
      expect(done.ok, done.error?.message).toBe(true);
    } finally {
      scope.IS_REACT_ACT_ENVIRONMENT = acting;
    }
    expect(heard).toContainEqual(["shape", "square"]);
    expect(heard).toContainEqual(["bypass", true]);
  });
});
