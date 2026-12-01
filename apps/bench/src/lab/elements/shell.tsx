import { useMemo } from "react";
import { Sidebar, SidebarInset, SidebarProvider } from "@/components/sidebar";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { useLab } from "@/lab/context";
import { BenchView } from "@/lab/elements/bench";
import { Explorer } from "@/lab/elements/explorer";
import { LabHeader } from "@/lab/elements/header";
import {
  layoutStorage,
  readSavedLayout,
  useFirstSize,
} from "@/lib/site/saved-layout";

const PANEL_SIZE = "320px";

/** The lab around one experiment: the experiments on the left, the bench above the bottom panel, the inspector on the right. */
export function LabShell() {
  const { actions, meta } = useLab();
  const savedPanel = useMemo(
    () => readSavedLayout("lab-rows", ["lab-main", "lab-panel"])?.[1],
    []
  );
  const firstSize = useFirstSize(savedPanel, PANEL_SIZE);
  return (
    <SidebarProvider>
      <Explorer current={meta.experiment.id} />
      <SidebarInset>
        <LabHeader />
        <ResizablePanelGroup
          autoSaveId="lab-rows"
          className="min-h-0 flex-1"
          controller={meta.rows}
          onLayoutCommit={actions.syncPanel}
          orientation="vertical"
          storage={layoutStorage}
        >
          <ResizablePanel id="lab-main" minSize="160px">
            <BenchView />
          </ResizablePanel>
          <ResizableHandle aria-label="Resize panel" data-agent-hidden />
          <ResizablePanel
            className="relative overflow-hidden"
            collapsible
            defaultSize={firstSize}
            id="lab-panel"
            minSize="120px"
          />
        </ResizablePanelGroup>
      </SidebarInset>
      <Sidebar data-agent-hidden side="right" title="Inspector" />
    </SidebarProvider>
  );
}
