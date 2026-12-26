import { Command, Prompt } from "@/components/docs/mdx/install";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDesign } from "@/hooks/use-design";
import { useFramework } from "@/hooks/use-framework";
import { usePresetCode } from "@/hooks/use-preset-code";
import { useSkin } from "@/hooks/use-skin";
import { useSkinAxes } from "@/hooks/use-skin-axes";
import { lookDeclarations } from "@/lib/design-system/look";
import {
  projectCommand,
  projectPrompt,
} from "@/lib/design-system/project-code";

/** The design on screen, in a project of the reader's framework: as a prompt for their agent, or as the command it runs. */
export function GetCode() {
  const [framework] = useFramework();
  const { style } = useDesign();
  const preset = usePresetCode();
  const [skin] = useSkin();
  const { values } = useSkinAxes();
  const design = { axes: lookDeclarations(values), preset, skin, style };

  return (
    <Dialog>
      <DialogTrigger render={<Button />}>Get the code</DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Get the code</DialogTitle>
          <DialogDescription>
            {framework === "react"
              ? "A new TanStack Start app in this design, with a first component."
              : "A first component in this style, added to your project."}
          </DialogDescription>
        </DialogHeader>
        {/* The blocks are the docs', whose space above is the page's. */}
        <Tabs className="min-w-0 [&_figure]:mt-0" defaultValue="prompt">
          <TabsList>
            <TabsTrigger value="prompt">Prompt</TabsTrigger>
            <TabsTrigger value="command">Command</TabsTrigger>
          </TabsList>
          <TabsContent value="prompt">
            <Prompt text={projectPrompt(framework, design)} />
          </TabsContent>
          <TabsContent className="min-w-0" value="command">
            <Command code={projectCommand(framework, design)} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
