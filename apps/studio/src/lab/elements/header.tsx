import { TerminalWindowIcon } from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { ComponentPalette } from "@/components/component-palette";
import { Hint } from "@/components/hint";
import { SidebarHeader, SidebarTrigger } from "@/components/sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { useLab } from "@/lab/context";
import { FrameRateBadge } from "@/lab/elements/frame-rate-badge";
import { WebMcpBadge } from "@/lab/elements/webmcp-badge";

/** The bar above the bench: the sidebars' buttons, the component on the bench, the page's frame rate, whether a browser agent can reach it, the theme and the bottom panel. The badges show while the bar has room for them, the frame rate the longest. */
export function LabHeader() {
  const { actions, meta, state } = useLab();
  const navigate = useNavigate();
  const pick = useCallback(
    async (component: string) => {
      await navigate({ params: { component }, to: "/lab/$component" });
    },
    [navigate]
  );
  return (
    <SidebarHeader
      className="@container/header justify-between"
      data-agent-hidden
    >
      <div className="flex min-w-0 items-center gap-2">
        <SidebarTrigger label="Toggle experiments" />
        <h1 className="sr-only">{meta.experiment.name}</h1>
        <ComponentPalette experiment={meta.experiment} onPick={pick} />
      </div>
      <div className="flex items-center gap-2">
        <FrameRateBadge />
        <WebMcpBadge active={state.webmcp} />
        <ThemeToggle />
        <Hint label="Toggle panel" shortcut="mod+j">
          <Button
            aria-controls="lab-panel"
            aria-expanded={state.panelOpen}
            aria-label="Toggle panel"
            onClick={actions.togglePanel}
            size="icon"
            variant="outline"
          >
            <TerminalWindowIcon aria-hidden />
          </Button>
        </Hint>
        <SidebarTrigger label="Toggle inspector" side="right" />
      </div>
    </SidebarHeader>
  );
}
