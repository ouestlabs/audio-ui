import * as React from "react";
import { IconPanel } from "@/components/icons/icon-panel";
import { CustomizerChoicesSkeleton } from "@/components/site/layout/framed-skeleton";
import { useSidebar } from "@/components/site/layout/sidebar";
import { useCustomizerScope } from "@/hooks/use-customizer-scope";
import { lazyComponent } from "@/lib/lazy";
import { CustomizerSidebarHeader } from "./sidebar-header";

/** Client-only: the address, the config kept and the theme pickers diverge from SSR; avoids hydration errors. */
const CustomizerSidebarContent = lazyComponent(
  () => import("./sidebar-content").then((m) => m.CustomizerSidebarContent),
  {
    loading: () => <CustomizerChoicesSkeleton />,
    ssr: false,
  }
);

/** What the panel holds: the icon picked on the icons' page, the design system's choices elsewhere. */
function PanelContent({
  anchorRef,
}: {
  anchorRef: React.RefObject<HTMLDivElement | null>;
}) {
  return useCustomizerScope() === "icons" ? (
    <IconPanel />
  ) : (
    <CustomizerSidebarContent anchorRef={anchorRef} isMobile={false} />
  );
}

/**
 * The customizer, in the right sidebar of the framed layout: a column from
 * `lg`, a drawer below it, where it carries its own header to close it.
 */
export function CustomizerPanel() {
  const { wide } = useSidebar();
  const anchorRef = React.useRef<HTMLDivElement | null>(null);

  return (
    <div className="customizer-aside flex h-full flex-col" ref={anchorRef}>
      {wide ? null : <CustomizerSidebarHeader />}
      <PanelContent anchorRef={anchorRef} />
    </div>
  );
}
