import type { SkinId } from "@/hooks/use-skin";
import type { FrameworkId } from "@/lib/docs/content/frameworks";
import { DEFAULT_CONFIG, type StyleName } from "@/registry/config";

/** The design a project starts in: its preset code, which shadcn's CLI reads, its style, which ours does, and its skin. */
interface ProjectDesign {
  /** The axes set over the skin's own, as CSS declarations. */
  axes?: readonly string[];
  preset: string;
  skin: SkinId;
  style: StyleName;
}

const AUDIO_SKILL = "npx skills add ouestlabs/audio-ui";

/** What puts a design in a project of `framework`: in React a new app by shadcn's CLI, elsewhere a component by ours. */
export function projectCommand(
  framework: FrameworkId,
  { preset, skin, style }: ProjectDesign
) {
  const items = skin === "digital" ? ["knob"] : ["knob", `skin-${skin}`];
  return framework === "react"
    ? `npx shadcn@latest init ${items.map((item) => `@audio-ui/${item}`).join(" ")} --preset ${preset} --base ${DEFAULT_CONFIG.base} --template ${DEFAULT_CONFIG.template}`
    : `npx @audio-ui/cli add ${items.join(" ")} --style ${style}`;
}

/** How a project wears the skin the command installs: nothing for Digital, which is the elements as they are. */
function wearSkin({ axes = [], skin }: ProjectDesign) {
  if (skin === "digital") {
    return [];
  }
  const own =
    axes.length > 0 ? `, and set these on it in CSS: ${axes.join(" ")}` : ".";
  return [
    `Put the classes skin-${skin} and audio-body on the element that holds the controls${own}`,
  ];
}

/** The same, as a prompt for an agent. */
export function projectPrompt(framework: FrameworkId, design: ProjectDesign) {
  const command = projectCommand(framework, design);
  return (
    framework === "react"
      ? [
          "Make sure the Audio UI, shadcn/ui and UI SDK skills are installed. If not, install them with:",
          `${AUDIO_SKILL}\nnpx skills add shadcn/ui\nnpx skills add vercel-labs/ui --skill ui-sdk`,
          "Then create a new TanStack Start app, with a first Audio UI component, using the following command:",
          command,
          ...wearSkin(design),
          "Add the other components the app needs the same way: npx shadcn@latest add @audio-ui/<name>",
        ]
      : [
          "Make sure the Audio UI skill is installed. If not, install it with:",
          AUDIO_SKILL,
          "Then add a first Audio UI component to this project using the following command:",
          command,
          ...wearSkin(design),
          "Add the other components the project needs the same way.",
        ]
  ).join("\n\n");
}
