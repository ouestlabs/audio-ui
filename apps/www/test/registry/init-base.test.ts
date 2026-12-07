import { describe, expect, test } from "bun:test";

import {
  buildRegistryBase,
  DEFAULT_CONFIG,
  type DesignSystemConfig,
} from "@/registry/config";

const build = (base: DesignSystemConfig["base"]) =>
  buildRegistryBase({ ...DEFAULT_CONFIG, base });

describe("/init", () => {
  test("each base installs the cn package shadcn's ui components import", () => {
    expect(build("ui-sdk").dependencies).toContain("cn");
    expect(build("base").dependencies).toContain("cn");
  });

  test("ui-sdk declares its layer before anything else and imports its stylesheet", () => {
    const css = Object.keys(build("ui-sdk").css);
    expect(css[0]).toBe("@layer ui-sdk");
    expect(css).toContain('@import "@ui-sdk/core/layer.css"');
  });

  test("base has no ui-sdk layer", () => {
    expect(Object.keys(build("base").css)).not.toContain("@layer ui-sdk");
  });
});
