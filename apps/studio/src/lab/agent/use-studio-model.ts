import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { getAgent } from "@/lab/agent/bridge";
import { createStudioModel } from "@/lab/agent/studio";
import { useLab } from "@/lab/context";
import { experiments } from "@/lab/experiments";
import { frameRate } from "@/lab/lib/frame-rate";
import { colorScheme } from "@/lib/site/color-scheme";

const PAGES = experiments.map(({ id }) => id);

/** Lets the agent read and change the studio around the bench, as long as the lab is open. */
export function useStudioModel() {
  const { actions, meta, state } = useLab();
  const navigate = useNavigate();
  const now = useRef({
    actions,
    navigate,
    read: {
      framework: state.framework,
      page: meta.experiment.id,
      panelOpen: state.panelOpen,
    },
  });
  now.current = {
    actions,
    navigate,
    read: {
      framework: state.framework,
      page: meta.experiment.id,
      panelOpen: state.panelOpen,
    },
  };
  useEffect(() => {
    const model = createStudioModel(
      {
        frameRate: frameRate.getSnapshot,
        open: (page) => {
          now.current.navigate({
            params: { component: page },
            search: (current) => current,
            to: "/lab/$component",
          });
        },
        pages: PAGES,
        read: () => now.current.read,
        setFramework: (framework) => now.current.actions.setView({ framework }),
        togglePanel: () => now.current.actions.togglePanel(),
      },
      colorScheme
    );
    return getAgent().register(model);
  }, []);
}
