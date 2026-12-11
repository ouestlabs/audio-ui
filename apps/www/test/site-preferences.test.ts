import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createKeptChoice } from "@/hooks/use-kept-choice";
import { SIDEBARS_MIGRATION_SCRIPT } from "@/lib/site/sidebars";

const clear = () => localStorage.clear();
beforeEach(clear);
afterEach(clear);

describe("the sidebars kept by an older version", () => {
  test("a closed navigation and customizer stay closed, under ui-sdk's keys", () => {
    localStorage.setItem(
      "components-layout",
      JSON.stringify({ sidebarOpen: false })
    );
    localStorage.setItem(
      "config",
      JSON.stringify({ customizerOpen: false, style: "nova" })
    );
    new Function(SIDEBARS_MIGRATION_SCRIPT)();
    expect(localStorage.getItem("site-navigation")).toBe("closed");
    expect(localStorage.getItem("site-customizer")).toBe("closed");
    expect(localStorage.getItem("components-layout")).toBeNull();
    expect(JSON.parse(localStorage.getItem("config") ?? "null")).toEqual({
      style: "nova",
    });
  });

  test("a choice made since is left as it is", () => {
    localStorage.setItem(
      "components-layout",
      JSON.stringify({ sidebarOpen: false })
    );
    localStorage.setItem("site-navigation", "open");
    new Function(SIDEBARS_MIGRATION_SCRIPT)();
    expect(localStorage.getItem("site-navigation")).toBe("open");
  });
});

describe("a kept choice", () => {
  const choice = () =>
    createKeptChoice({
      attribute: "data-test-choice",
      key: "test-choice",
      param: "choice",
      values: ["a", "b"],
    });

  test("reads the value kept under its key, and nothing for one it does not know", () => {
    localStorage.setItem("test-choice", "b");
    expect(choice().read()).toBe("b");
    localStorage.setItem("test-choice", "c");
    expect(choice().read()).toBeNull();
  });

  test("keeps a choice as the raw value, as older versions did", () => {
    const kept = choice();
    kept.remember("a");
    expect(localStorage.getItem("test-choice")).toBe("a");
    expect(kept.read()).toBe("a");
    kept.remember(null);
    expect(kept.read()).toBeNull();
  });
});

describe("the config", () => {
  test("one saved by an older version, or in another tab, gets the choices added since", async () => {
    const { DEFAULT_CONFIG, keptBase, useConfig } = await import(
      "@/hooks/use-config"
    );
    const { renderHook, act } = await import("@testing-library/react");
    const { result } = renderHook(() => useConfig());
    const older = JSON.stringify({ style: "lyra" });
    act(() => {
      localStorage.setItem("config", older);
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: "config",
          newValue: older,
          storageArea: localStorage,
        })
      );
    });
    expect(result.current[0]).toEqual({ ...DEFAULT_CONFIG, style: "lyra" });
    expect(keptBase()).toBeNull();

    act(() => result.current[1]((config) => ({ ...config, style: "vega" })));
    expect(result.current[0].style).toBe("vega");
    expect(JSON.parse(localStorage.getItem("config") ?? "null").style).toBe(
      "vega"
    );
    expect(keptBase()).toBe("ui-sdk");

    // Saved on the `base` base, which the registry no longer builds: read as ui-sdk, the other choices kept.
    const removed = JSON.stringify({ base: "base", style: "lyra" });
    act(() => {
      localStorage.setItem("config", removed);
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: "config",
          newValue: removed,
          storageArea: localStorage,
        })
      );
    });
    expect(result.current[0]).toEqual({ ...DEFAULT_CONFIG, style: "lyra" });
    expect(keptBase()).toBeNull();
    // The config is the page's: the files that run after this one find it as a new page has it.
    act(() => result.current[1](DEFAULT_CONFIG));
  });
});
