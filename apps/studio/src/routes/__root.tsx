import {
  createRootRoute,
  HeadContent,
  Scripts,
  useRouter,
} from "@tanstack/react-router";
import { prepareAnnouncements } from "@ui-sdk/core";
import { type ReactNode, useEffect } from "react";
import { SiteError, SiteNotFound } from "@/components/site-fallback";
import { Preferences } from "@/components/ui/preferences";
import { colorScheme } from "@/lib/site/color-scheme";
import { focusTitle } from "@/lib/site/focus-title";
import { HIGHLIGHT_CSS } from "@/lib/site/highlight";
import { PLATFORM_SCRIPT } from "@/lib/site/platform";
import { SITE_NAME } from "@/lib/site/site-name";
import appCss from "../styles/globals.css?url";

const SITE_PREFERENCES = [colorScheme];

export const Route = createRootRoute({
  errorComponent: SiteError,
  head: () => ({
    links: [
      { href: appCss, rel: "stylesheet" },
      { href: "/icon.svg", rel: "icon", type: "image/svg+xml" },
    ],
    meta: [
      { charSet: "utf-8" },
      { content: "width=device-width, initial-scale=1", name: "viewport" },
      { title: SITE_NAME },
      { content: "noindex", name: "robots" },
    ],
    scripts: [{ children: PLATFORM_SCRIPT }],
    styles: [{ children: HIGHLIGHT_CSS }],
  }),
  notFoundComponent: SiteNotFound,
  shellComponent: RootDocument,
});

/** Moves focus to the new page's title after each navigation, as a page load would. */
function useFocusTitleOnNavigation() {
  const router = useRouter();
  useEffect(
    () =>
      router.subscribe("onResolved", ({ pathChanged }) => {
        if (pathChanged) {
          focusTitle();
        }
      }),
    [router]
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  useFocusTitleOnNavigation();
  useEffect(() => {
    prepareAnnouncements(document);
  }, []);
  return (
    <html
      data-color-scheme={colorScheme.initialState.value}
      lang="en"
      suppressHydrationWarning
    >
      <head>
        <HeadContent />
      </head>
      <body className="antialiased">
        <Preferences preferences={SITE_PREFERENCES}>{children}</Preferences>
        <Scripts />
      </body>
    </html>
  );
}
