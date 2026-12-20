import { createResizableController } from "@ui-sdk/react/resizable";
import { useCallback, useMemo } from "react";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { RunnerProvider } from "@/lab/elements/console/runner/context";
import { Controls } from "@/lab/elements/console/runner/controls";
import { Editor } from "@/lab/elements/console/runner/editor";
import { Output } from "@/lab/elements/console/runner/output";
import { layoutStorage, readSavedLayout } from "@/lib/site/saved-layout";
import { useWide } from "@/lib/site/use-wide";

/** The editor's share of the console, in percent. */
const STEPS_SIZE = 45;

/** The console: what to send on one side, what came back on the other, side by side on a wide window and one above the other on a narrow one. */
export function Runner() {
  const wide = useWide();
  const controller = useMemo(() => createResizableController(), []);
  const savedSteps = useMemo(
    () =>
      readSavedLayout("lab-console", ["console-steps", "console-result"])?.[0],
    []
  );
  const restore = useCallback(() => {
    controller.resize("console-steps", STEPS_SIZE);
  }, [controller]);
  return (
    <RunnerProvider>
      <div className="flex h-full flex-col">
        <ResizablePanelGroup
          autoSaveId="lab-console"
          className="min-h-0 flex-1 rounded-none border-0 inset-ring-0 max-lg:flex-col! max-lg:*:data-[slot=resizable-handle]:h-px max-lg:*:data-[slot=resizable-handle]:w-full"
          controller={controller}
          orientation={wide ? "horizontal" : "vertical"}
          storage={layoutStorage}
        >
          <ResizablePanel
            defaultSize={savedSteps ?? STEPS_SIZE}
            id="console-steps"
            minSize={wide ? "280px" : 20}
          >
            <Editor />
          </ResizablePanel>
          <ResizableHandle aria-label="Resize result" onReset={restore} />
          <ResizablePanel
            className="overflow-hidden"
            id="console-result"
            minSize={wide ? "340px" : 20}
          >
            <Output />
          </ResizablePanel>
        </ResizablePanelGroup>
        <Controls />
      </div>
    </RunnerProvider>
  );
}
