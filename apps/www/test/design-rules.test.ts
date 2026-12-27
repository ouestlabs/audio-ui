import { describe, expect, test } from "bun:test";
import { decodePreset } from "shadcn/preset";
import { allowedDesign, takesRadius } from "@/lib/design-system/design-rules";
import { DEFAULT_PRESET_CODE } from "@/lib/design-system/preset-code";
import {
  projectCommand,
  projectPrompt,
} from "@/lib/design-system/project-code";
import { DEFAULT_CONFIG, type DesignSystemConfig } from "@/registry/config";

const design: DesignSystemConfig = {
  ...DEFAULT_CONFIG,
  menuAccent: "bold",
  radius: "large",
};

describe("the choices one design allows", () => {
  test("a square style has no radius, whatever the one picked", () => {
    expect(allowedDesign({ ...design, style: "lyra" }).radius).toBe("none");
    expect(allowedDesign({ ...design, style: "sera" }).radius).toBe("none");
    expect(allowedDesign({ ...design, style: "maia" }).radius).toBe("large");
  });

  test("Rhea stops before the large radius", () => {
    expect(takesRadius("rhea", "large")).toBe(false);
    expect(takesRadius("rhea", "medium")).toBe(true);
    expect(allowedDesign({ ...design, style: "rhea" }).radius).toBe("default");
  });

  test("the theme of a base color goes with that base color alone", () => {
    expect(
      allowedDesign({ ...design, baseColor: "stone", theme: "neutral" }).theme
    ).toBe("stone");
    expect(
      allowedDesign({ ...design, baseColor: "stone", theme: "blue" }).theme
    ).toBe("blue");
  });

  test("a translucent menu takes no bold accent", () => {
    const menus = [
      "default",
      "default-translucent",
      "inverted-translucent",
    ] as const;
    expect(
      menus.map(
        (menuColor) => allowedDesign({ ...design, menuColor }).menuAccent
      )
    ).toEqual(["bold", "subtle", "subtle"]);
  });
});

describe("what Get the code gives", () => {
  const chosen = {
    preset: DEFAULT_PRESET_CODE,
    skin: "digital",
    style: "lyra",
  } as const;

  test("in React, a TanStack Start app in the design, on the ui-sdk base", () => {
    expect(projectCommand("react", chosen)).toBe(
      `npx shadcn@latest init @audio-ui/knob --preset ${DEFAULT_PRESET_CODE} --base ui-sdk --template start`
    );
    expect(decodePreset(DEFAULT_PRESET_CODE)?.iconLibrary).toBe("phosphor");
  });

  test("elsewhere, a component in the style, by our CLI", () => {
    for (const framework of ["vue", "svelte", "web"] as const) {
      expect(projectCommand(framework, chosen)).toBe(
        "npx @audio-ui/cli add knob --style lyra"
      );
    }
  });

  test("the prompt runs the same command, after the skills", () => {
    for (const framework of ["react", "vue"] as const) {
      const prompt = projectPrompt(framework, chosen);
      expect(prompt).toContain("npx skills add ouestlabs/audio-ui");
      expect(prompt).toContain(projectCommand(framework, chosen));
      expect(prompt).not.toContain("skin-");
    }
  });

  test("a skin is installed with the component, and the prompt says where it goes", () => {
    const skinned = {
      ...chosen,
      axes: ["--audio-depth: 2;"],
      skin: "hardware",
    } as const;
    expect(projectCommand("react", skinned)).toContain(
      "init @audio-ui/knob @audio-ui/skin-hardware --preset"
    );
    expect(projectCommand("vue", skinned)).toBe(
      "npx @audio-ui/cli add knob skin-hardware --style lyra"
    );
    for (const framework of ["react", "vue"] as const) {
      const prompt = projectPrompt(framework, skinned);
      expect(prompt).toContain(projectCommand(framework, skinned));
      expect(prompt).toContain("classes skin-hardware and audio-body");
      expect(prompt).toContain("--audio-depth: 2;");
    }
  });
});
