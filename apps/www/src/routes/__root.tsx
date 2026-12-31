import { PostHogProvider } from "@posthog/react";
import { createThemeCss } from "@tanstack/highlight/theme";
import { githubDarkTheme } from "@tanstack/highlight/themes/github-dark";
import { githubLightTheme } from "@tanstack/highlight/themes/github-light";
import { TanStackDevtools } from "@tanstack/react-devtools";
import {
  createRootRoute,
  HeadContent,
  Outlet,
  redirect,
  Scripts,
  useRouterState,
} from "@tanstack/react-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";
import { preferencesScript } from "@ui-sdk/core";
import { Preferences } from "@ui-sdk/react/preferences";
import posthog, { type PostHogConfig } from "posthog-js";
import { useEffect } from "react";
import { PresetHandler } from "@/components/customizer/preset-handler";
import { IconsProvider } from "@/components/icons/icons-context";
import { FpsIndicator } from "@/components/site/fps-indicator";
import { JsonLd } from "@/components/site/json-ld";
import { PageTools } from "@/components/site/page-tools";
import { QueryProvider } from "@/components/site/providers/query-provider";
import { TailwindIndicator } from "@/components/site/tailwind-indicator";
import { keptBase } from "@/hooks/use-config";
import { frameworkChoice, keptFramework } from "@/hooks/use-framework";
import { densityChoice, sizeChoice } from "@/hooks/use-look";
import { skinChoice } from "@/hooks/use-skin";
import { stylingChoice } from "@/hooks/use-styling";
import { META_THEME_COLORS, siteConfig } from "@/lib/config";
import { DESIGN_SYSTEM_BOOT_SCRIPT } from "@/lib/design-system/boot-cache";
import { axisChoices } from "@/lib/design-system/look";
import { watchStyleCss } from "@/lib/design-system/style-css";
import {
  FRAMEWORK_CLASS_SCRIPT,
  FRAMEWORK_REDIRECT_SCRIPT,
} from "@/lib/docs/content/framework-paths";
import { keptRedirectSearch } from "@/lib/docs/content/kept-redirect";
import { watchPreloadErrors } from "@/lib/load-failure";
import {
  buildAuthorJsonLd,
  buildOrganizationJsonLd,
  buildPageMetadata,
  buildWebSiteJsonLd,
  DEFAULT_ROBOTS,
  getSiteAuthors,
} from "@/lib/seo/seo";
import {
  COLOR_SCHEME_CLASS_SCRIPT,
  colorScheme,
  followColorScheme,
} from "@/lib/site/color-scheme";
import {
  customizer,
  navigation,
  SIDEBARS_MIGRATION_SCRIPT,
} from "@/lib/site/sidebars";
import { guardTranslatedPage } from "@/lib/translated-page";
import { cn } from "@/lib/utils";
import { DEFAULT_CONFIG } from "@/registry/config";
import fontsCss from "@/styles/fonts.css?url";
import globalsCss from "@/styles/globals.css?url";

const posthogKey = import.meta.env.VITE_PUBLIC_POSTHOG_KEY;
/**
 * The live demos: every preview's panel, and the home's editor. They change
 * the page at every frame and are hit to be played: recorded and
 * autocaptured, their changes and clicks cost the main thread as much as
 * React does during a zoom of the arrangement. A session shows them as a box.
 */
const DEMOS = '[data-slot="preview"], [data-demo]';
/** PostHog reads through the site's own address (/ingest), so blockers leave it be; it is off in development and without a key. */
const POSTHOG_OPTIONS: Partial<PostHogConfig> = {
  api_host: "/ingest",
  // A custom list replaces PostHog's own, which it keeps here.
  autocapture: {
    css_selector_ignorelist: [
      ".ph-no-autocapture",
      "[data-ph-no-autocapture]",
      DEMOS,
    ],
  },
  // Nor is a press in a demo a click that did nothing.
  capture_dead_clicks: { css_selector_ignorelist: [DEMOS] },
  capture_exceptions: true,
  defaults: "2026-01-30",
  // A drum pad is there to be hit fast: that is playing, not a rage click.
  rageclick: { css_selector_ignorelist: [DEMOS] },
  session_recording: { blockSelector: DEMOS },
  ui_host: "https://us.posthog.com",
};

/**
 * PostHog's provider holds the client from the first render, but the client
 * starts when the browser is idle, after the page is interactive: its session
 * recorder walks the whole DOM once, a long task that would otherwise freeze
 * the page's first animations. Events fired before then queue up.
 */
/** Keeps the page showing the reader's theme as it changes. */
function ColorSchemeClass() {
  useEffect(() => followColorScheme(), []);
  return null;
}

/** Keeps the page carrying the CSS of the style it shows. */
function StyleSheets() {
  useEffect(() => watchStyleCss(), []);
  return null;
}

/** Reloads the page once when a newer deploy has replaced a chunk it asks for. */
function PreloadErrors() {
  useEffect(() => watchPreloadErrors(), []);
  return null;
}

/** Keeps the page up when the browser translates it. */
function TranslatedPage() {
  useEffect(() => guardTranslatedPage(), []);
  return null;
}

/**
 * Whether the page shows a component: it is not recorded then. The session
 * recorder hears every change of the page, the demos' it leaves out among
 * them, which costs a zoom of the arrangement frames.
 */
const showsComponent = () =>
  document.querySelector('[data-slot="component-preview"]') !== null;

function Analytics({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (!(import.meta.env.PROD && posthogKey)) {
      return;
    }
    const start = () =>
      posthog.init(posthogKey, {
        ...POSTHOG_OPTIONS,
        disable_session_recording: showsComponent(),
      });
    if (typeof requestIdleCallback === "function") {
      const id = requestIdleCallback(start, { timeout: 5000 });
      return () => cancelIdleCallback(id);
    }
    const id = setTimeout(start, 2000);
    return () => clearTimeout(id);
  }, []);
  const shown = useRouterState({
    select: ({ resolvedLocation }) => resolvedLocation?.pathname,
  });
  useEffect(() => {
    // Before it is loaded, its start reads the page itself.
    if (!(shown && posthog.__loaded)) {
      return;
    }
    if (showsComponent()) {
      posthog.stopSessionRecording();
    } else {
      posthog.startSessionRecording();
    }
  }, [shown]);

  if (!(import.meta.env.PROD && posthogKey)) {
    return children;
  }
  return <PostHogProvider client={posthog}>{children}</PostHogProvider>;
}

const SITE_KEYWORDS = [
  "audio ui components",
  "react audio components",
  "shadcn audio components",
  "web audio react",
  "audio player react",
  "knob component react",
  "fader component react",
  "xy pad react",
  "channel strip react",
  "shadcn/ui audio",
  "shadcn/ui",
  "shadcn ui",
  "shadcn ecosystem",
  "React components",
  "Tailwind CSS components",
  "open source UI",
  "component library",
  "design system",
];

const SITE_PREFERENCES = [
  colorScheme,
  navigation,
  customizer,
  frameworkChoice.preference,
  stylingChoice.preference,
  skinChoice.preference,
  sizeChoice.preference,
  densityChoice.preference,
  ...Object.values(axisChoices).map((choice) => choice.preference),
];

/**
 * Before the first paint: the reader's preferences on the page, as ui-sdk keeps them, and the classes the styles read from them.
 * Once a document: the router puts the head's scripts back after a navigation, and ui-sdk's would show the values it read on load.
 */
const PREFERENCES_SCRIPT = `if(!window.__sitePreferences){window.__sitePreferences=true;${SIDEBARS_MIGRATION_SCRIPT}${preferencesScript(SITE_PREFERENCES)};${COLOR_SCHEME_CLASS_SCRIPT}}`;

const KEPT_CLASSES_SCRIPT = `
  try {
    ${FRAMEWORK_CLASS_SCRIPT}
  } catch (_) {}
`;

/** The colors of highlighted code, without the themes' own ground: this sheet is in no layer, so it would win over the site's and cover the panel's. */
const HIGHLIGHT_THEME_CSS = createThemeCss({
  dark: { ...githubDarkTheme, background: "transparent" },
  darkSelector: ".dark",
  light: { ...githubLightTheme, background: "transparent" },
});

// The site-wide defaults of the meta tags; a page's own replace them, and its links (canonical, alternates) come from the page alone.
const siteHead = buildPageMetadata({
  description: siteConfig.description,
  keywords: SITE_KEYWORDS,
  path: "/",
  robots: DEFAULT_ROBOTS,
  title: siteConfig.name,
});

/** Whether a page has been loaded: the address of the first one is the reader's choice, a link followed after it goes to their base. */
let arrived = false;

export const Route = createRootRoute({
  // A link to a page that has an address for the framework kept goes to it, as a page loaded whole does (FRAMEWORK_REDIRECT_SCRIPT).
  beforeLoad: ({ cause, location }) => {
    const inSite = arrived;
    if (cause !== "preload") {
      arrived = true;
    }
    const search = keptRedirectSearch({
      base: keptBase(),
      framework: keptFramework(),
      inSite,
      pathname: location.pathname,
      search: location.search as { base?: unknown; framework?: unknown },
    });
    if (search) {
      throw redirect({
        replace: true,
        search: search as never,
        to: location.pathname as never,
      });
    }
  },
  component: RootDocument,
  head: () => ({
    links: [
      { href: globalsCss, rel: "stylesheet" },
      { href: fontsCss, rel: "stylesheet" },
      { href: "/manifest.webmanifest", rel: "manifest" },
      { href: "/icon.svg", rel: "icon", type: "image/svg+xml" },
      { href: "/apple-icon.png", rel: "apple-touch-icon" },
      // Where a program finds the APIs (RFC 9727) and their description (RFC 8631).
      { href: "/.well-known/api-catalog", rel: "api-catalog" },
      { href: "/openapi.json", rel: "service-desc", type: "application/json" },
    ],
    meta: [
      { charSet: "utf-8" },
      // Without a nonce, ui-sdk writes its styles as adopted sheets rather than a `<style>` in the head, which React would hydrate in place of the page's own.
      { property: "csp-nonce" },
      { content: "width=device-width, initial-scale=1", name: "viewport" },
      // The colors of both themes go with it, for the script that picks one before the first paint (COLOR_SCHEME_CLASS_SCRIPT).
      {
        content: META_THEME_COLORS.light,
        "data-dark": META_THEME_COLORS.dark,
        "data-light": META_THEME_COLORS.light,
        name: "theme-color",
      },
      ...getSiteAuthors(),
      ...siteHead.meta,
    ],
    scripts: [
      { children: PREFERENCES_SCRIPT },
      { children: KEPT_CLASSES_SCRIPT },
      { children: FRAMEWORK_REDIRECT_SCRIPT },
      { children: DESIGN_SYSTEM_BOOT_SCRIPT },
    ],
    styles: [{ children: HIGHLIGHT_THEME_CSS }],
  }),
});

function RootDocument() {
  return (
    <html
      className="no-scrollbar overscroll-none"
      data-color-scheme={colorScheme.initialState.value}
      data-scroll-behavior="smooth"
      lang="en"
      suppressHydrationWarning
    >
      <head>
        <HeadContent />
      </head>
      <body
        className={cn(
          "group/body overscroll-none antialiased [--footer-height:--spacing(14)] [--header-height:--spacing(14)] xl:[--footer-height:--spacing(24)]",
          // The default style and base color, until the boot script or the customizer puts the reader's: shadcn's ui reads its classes from them.
          `style-${DEFAULT_CONFIG.style} base-color-${DEFAULT_CONFIG.baseColor}`
        )}
        suppressHydrationWarning
      >
        <JsonLd data={buildWebSiteJsonLd()} />
        <JsonLd data={buildOrganizationJsonLd()} />
        <JsonLd data={buildAuthorJsonLd()} />
        <Preferences preferences={SITE_PREFERENCES}>
          <QueryProvider>
            <Analytics>
              {/* What the icons' page shows: read by its frame and by the header's menu, which a page outside the site's layout draws too. */}
              <IconsProvider>
                <Outlet />
              </IconsProvider>
            </Analytics>
            <TailwindIndicator />
            <FpsIndicator />
            <StyleSheets />
            <PreloadErrors />
            <TranslatedPage />
            <PresetHandler />
            <PageTools />
          </QueryProvider>
          <ColorSchemeClass />
        </Preferences>
        {import.meta.env.DEV ? (
          <TanStackDevtools
            config={{ position: "bottom-right" }}
            plugins={[
              {
                name: "TanStack Router",
                render: <TanStackRouterDevtoolsPanel />,
              },
            ]}
          />
        ) : null}
        <Scripts />
      </body>
    </html>
  );
}
