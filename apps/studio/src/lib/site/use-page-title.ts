import { useEffect } from "react";
import { SITE_NAME } from "@/lib/site/site-name";

/** Names the tab while a page shows, and gives the name back when it goes. */
export function usePageTitle(title: string) {
  useEffect(() => {
    const before = document.title;
    const own = `${title} · ${SITE_NAME}`;
    document.title = own;
    return () => {
      if (document.title === own) {
        document.title = before;
      }
    };
  }, [title]);
}
