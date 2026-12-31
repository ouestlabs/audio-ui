import { MagnifyingGlassIcon } from "@phosphor-icons/react/ssr";
import { createThemeCss } from "@tanstack/highlight/theme";
import { githubDarkTheme } from "@tanstack/highlight/themes/github-dark";
import { githubLightTheme } from "@tanstack/highlight/themes/github-light";
import { TanStackDevtools } from "@tanstack/react-devtools";
import {
  createRootRoute,
  HeadContent,
  Link,
  Scripts,
} from "@tanstack/react-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";
import { ThemeProvider } from "next-themes";
import { LabShell } from "@/components/site/layout/shell";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { SITE } from "../lib/seo";

import appCss from "../styles/globals.css?url";

/**
 * Run in the head, before anything is painted: notes which sidebars were left
 * shut (the navigation) or open (the details) on the page itself, so the page
 * is drawn that way from the start and nothing opens then closes while it
 * loads. The keys are the ones `usePersistedState` writes.
 */
const LAYOUT_BOOT_SCRIPT = `(function(){try{var r=document.documentElement;if(localStorage.getItem("lab:navigation")==="false")r.setAttribute("data-nav-closed","");if(localStorage.getItem("lab:details")==="true")r.setAttribute("data-details-open","")}catch(_){}})()`;

/** The colors of highlighted code, without the themes' own ground: this sheet comes after the lab's, so it would cover the dialog's. */
const HIGHLIGHT_THEME_CSS = createThemeCss({
  dark: { ...githubDarkTheme, background: "transparent" },
  darkSelector: ".dark",
  light: { ...githubLightTheme, background: "transparent" },
});

export const Route = createRootRoute({
  head: () => ({
    scripts: [{ children: LAYOUT_BOOT_SCRIPT }],
    styles: [{ children: HIGHLIGHT_THEME_CSS }],
    links: [
      { href: appCss, rel: "stylesheet" },
      { href: "/icon.svg", rel: "icon", type: "image/svg+xml" },
      { href: "/icon.png", rel: "icon", sizes: "512x512", type: "image/png" },
      { href: "/apple-icon.png", rel: "apple-touch-icon" },
    ],
    meta: [
      { charSet: "utf-8" },
      { content: "width=device-width, initial-scale=1", name: "viewport" },
      {
        content: SITE.themeColor.light,
        media: "(prefers-color-scheme: light)",
        name: "theme-color",
      },
      {
        content: SITE.themeColor.dark,
        media: "(prefers-color-scheme: dark)",
        name: "theme-color",
      },
      { content: "Audio UI", name: "author" },
    ],
  }),
  notFoundComponent: NotFound,
  shellComponent: RootDocument,
});

function NotFound() {
  return (
    <Empty className="flex-1">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <MagnifyingGlassIcon aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>Device not found</EmptyTitle>
        <EmptyDescription>
          This address is not a device of the lab.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button render={<Link to="/" />} variant="outline">
          See all devices
        </Button>
      </EmptyContent>
    </Empty>
  );
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          disableTransitionOnChange
          enableColorScheme
          enableSystem
        >
          <LabShell>{children}</LabShell>
        </ThemeProvider>
        <TanStackDevtools
          config={{
            position: "bottom-right",
          }}
          plugins={[
            {
              name: "Tanstack Router",
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  );
}
