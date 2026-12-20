import { expect, it } from "bun:test";
import { createStudioModel, type StudioHost } from "@/lab/agent/studio";
import type { Framework } from "@/lab/lib/search";
import { createModelAgent } from "@/lib/models/agent";

function make() {
  const now = {
    framework: "react" as Framework,
    page: "knob",
    panelOpen: true,
  };
  let theme: "dark" | "light" | "system" = "system";
  const host: StudioHost = {
    frameRate: () => ({
      droppedFrames: 2,
      fps: 56,
      screenHz: 60,
      slowestFrameMs: 50,
    }),
    open: (page) => {
      now.page = page;
    },
    pages: ["knob", "transport"],
    read: () => now,
    setFramework: (framework) => {
      now.framework = framework;
    },
    togglePanel: () => {
      now.panelOpen = !now.panelOpen;
    },
  };
  const scheme = {
    get: () => ({
      resolved: theme === "dark" ? "dark" : "light",
      system: "light",
      value: theme,
    }),
    set: (next: typeof theme) => {
      theme = next;
    },
  } as unknown as Parameters<typeof createStudioModel>[1];
  const agent = createModelAgent({ allow: () => true });
  agent.register(createStudioModel(host, scheme));
  const act = (action: string, ...args: unknown[]) =>
    agent.act({ steps: [{ action, args, ref: "Studio" }] });
  const entry = () =>
    agent.snapshot().find(({ label }) => label === "Studio") as Record<
      string,
      unknown
    >;
  return { act, entry };
}

it("reads the studio's page, framework, theme, panel and frame rate, and changes them as the header does", async () => {
  const { act, entry } = make();
  expect(entry()).toMatchObject({
    component: "studio",
    frameRate: { droppedFrames: 2, fps: 56, screenHz: 60, slowestFrameMs: 50 },
    framework: "react",
    page: "knob",
    pages: ["knob", "transport"],
    panelOpen: true,
    theme: "system",
  });
  await act("open", "transport");
  await act("setFramework", "vue");
  await act("setTheme", "dark");
  await act("togglePanel");
  expect(entry()).toMatchObject({
    framework: "vue",
    page: "transport",
    panelOpen: false,
    theme: "dark",
    themeShown: "dark",
  });
});

it("refuses a page, a framework or a theme it does not have", async () => {
  const { act } = make();
  expect((await act("open", "nowhere")).error?.message).toContain("knob");
  expect((await act("setFramework", "solid")).error?.message).toContain("vue");
  expect((await act("setTheme", "blue")).error?.message).toContain("dark");
});
