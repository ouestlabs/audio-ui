import { DocsNavigation } from "@/components/docs/page/sidebar";
import { IconSidebarContent } from "@/components/icons/icon-sidebar";
import { SidebarContent } from "@/components/site/layout/sidebar";
import type { source } from "@/lib/docs/content/source";

export type SiteSection = "docs" | "icons";

/**
 * What the navigation sidebar of the site holds. Its header (the logo, the
 * section tabs, the search) stays put while the links under it follow the
 * section: the docs' pages or the icons'.
 */
export function SiteSidebar({
  header,
  section,
  tree,
}: {
  header?: React.ReactNode;
  section: SiteSection;
  tree: ReturnType<typeof source.getPageTree>;
}) {
  return (
    <>
      {header}
      <SidebarContent className="gap-0 overflow-hidden p-0">
        {section === "icons" ? <IconSidebarContent /> : null}
        {section === "docs" ? <DocsNavigation tree={tree} /> : null}
      </SidebarContent>
    </>
  );
}
