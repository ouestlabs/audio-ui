import { useCallback, useMemo } from "react";
import { SidebarInset, SidebarProvider } from "@/components/sidebar";
import {
  Resizable,
  ResizableHandle,
  ResizablePanel,
} from "@/components/ui/resizable";
import { useStudioModel } from "@/lab/agent/use-studio-model";
import { useLab } from "@/lab/context";
import { BenchView } from "@/lab/elements/bench";
import { Console } from "@/lab/elements/console";
import { Explorer } from "@/lab/elements/explorer";
import { LabHeader } from "@/lab/elements/header";
import { Inspector } from "@/lab/elements/inspector";
import {
  layoutStorage,
  readSavedLayout,
  useFirstSize,
} from "@/lib/site/saved-layout";

const PANEL_SIZE = "320px";
const SNAP_POINTS = [25, 50, 75];

/** The lab around one experiment: the experiments on the left, the bench above the bottom panel, the inspector on the right. */
export function LabShell() {
  const { actions, meta } = useLab();
  useStudioModel();
  const savedPanel = useMemo(
    () => readSavedLayout("lab-rows", ["lab-main", "lab-panel"])?.[1],
    []
  );
  const firstSize = useFirstSize(savedPanel, PANEL_SIZE);
  const { rows } = meta;
  const restore = useCallback(() => {
    rows.resize("lab-panel", PANEL_SIZE);
  }, [rows]);
  return (
    <SidebarProvider>
      <Explorer current={meta.experiment.id} />
      <SidebarInset>
        <LabHeader />
        <Resizable
          autoSaveId="lab-rows"
          className="min-h-0 flex-1 rounded-none border-0 inset-ring-0"
          controller={rows}
          onLayoutCommit={actions.syncPanel}
          orientation="vertical"
          snapPoints={SNAP_POINTS}
          storage={layoutStorage}
        >
          <ResizablePanel id="lab-main" minSize="160px">
            <BenchView />
          </ResizablePanel>
          <ResizableHandle
            aria-label="Resize panel"
            data-agent-hidden
            onReset={restore}
          />
          <ResizablePanel
            className="relative overflow-hidden"
            collapsible
            defaultSize={firstSize}
            id="lab-panel"
            minSize="120px"
          >
            <Console />
          </ResizablePanel>
        </Resizable>
      </SidebarInset>
      <Inspector />
    </SidebarProvider>
  );
}
