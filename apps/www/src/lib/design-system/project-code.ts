import type { FrameworkId } from "@/lib/docs/content/frameworks";
import { DEFAULT_CONFIG, type StyleName } from "@/registry/config";

/** The design a project starts in: its preset code, which shadcn's CLI reads, and its style, which ours does. */
interface ProjectDesign {
  preset: string;
  style: StyleName;
}

const AUDIO_SKILL = "npx skills add ouestlabs/audio-ui";

/** What puts a design in a project of `framework`: in React a new app by shadcn's CLI, elsewhere a component by ours. */
export function projectCommand(
  framework: FrameworkId,
  { preset, style }: ProjectDesign
) {
  return framework === "react"
    ? `npx shadcn@latest init @audio-ui/knob --preset ${preset} --base ${DEFAULT_CONFIG.base} --template ${DEFAULT_CONFIG.template}`
    : `npx @audio-ui/cli add knob --style ${style}`;
}

/** The same, as a prompt for an agent. */
export function projectPrompt(framework: FrameworkId, design: ProjectDesign) {
  const command = projectCommand(framework, design);
  return (
    framework === "react"
      ? [
          "Make sure the audio/ui, shadcn/ui and UI SDK skills are installed. If not, install them with:",
          `${AUDIO_SKILL}\nnpx skills add shadcn/ui\nnpx skills add vercel-labs/ui --skill ui-sdk`,
          "Then create a new TanStack Start app, with a first audio/ui component, using the following command:",
          command,
          "Add the other components the app needs the same way: npx shadcn@latest add @audio-ui/<name>",
        ]
      : [
          "Make sure the audio/ui skill is installed. If not, install it with:",
          AUDIO_SKILL,
          "Then add a first audio/ui component to this project using the following command:",
          command,
          "Add the other components the project needs the same way.",
        ]
  ).join("\n\n");
}
