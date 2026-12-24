import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import {
  setEditorExpanded,
  useEditorExpanded,
} from "@/components/site/home/editor-expanded";
import { HomeGuide } from "@/components/site/home/home-guide";
import { HomeHero } from "@/components/site/home/home-hero";
import { JsonLd } from "@/components/site/json-ld";
import { siteConfig } from "@/lib/config";
import { getHomeIndex } from "@/lib/docs/content/spaces";
import { buildPageMetadata, buildSoftwareJsonLd } from "@/lib/seo/seo";
import { cn } from "@/lib/utils";
import BlockAudioEditor from "@/registry/bases/components/audio-editor/react/block-audio-editor";

/** The component spaces and the guides, read once on the server. */
const loadHome = createServerFn({ method: "GET" }).handler(() =>
  getHomeIndex()
);

const title =
  "audio/ui: Audio UI Components for React, Vue, Svelte and the Web";

export const Route = createFileRoute("/_site/")({
  // Its audio editor is the registry's, for every framework: each choice of the customizer shows on it. The title and the editor fill the frame, so its fade at the foot waits for a scroll.
  staticData: { customizer: "all", fillsFrame: true },
  component: IndexPage,
  // The docs do not change while the site runs: read once, not on every visit.
  gcTime: Number.POSITIVE_INFINITY,
  loader: () => loadHome(),
  staleTime: Number.POSITIVE_INFINITY,
  head: () =>
    buildPageMetadata({
      description: siteConfig.description,
      keywords: [
        "audio ui components",
        "react audio components",
        "shadcn audio components",
        "headless audio primitives react",
        "audio ui mcp server",
        "audio ui agent skill",
        "web audio react",
        "audio player react",
        "knob component react",
        "fader component react",
        "xy pad react",
        "channel strip react",
        "shadcn/ui audio",
        "shadcn create",
        "shadcn ui extensions",
        "shadcn ui components",
        "free shadcn components",
        "open-source shadcn components",
      ],
      path: "/",
      title,
    }),
});

function IndexPage() {
  const { guides, primitives, spaces } = Route.useLoaderData();
  // The bar's button gives the editor the whole inset; leaving the home gives it back.
  const expanded = useEditorExpanded();
  useEffect(() => () => setEditorExpanded(false), []);
  return (
    <>
      <JsonLd data={buildSoftwareJsonLd()} />
      {/* The title and the editor under it fill what the frame shows, the editor taking what the title leaves: both in view as the page opens, the frame's fade at its foot waiting for a scroll (`fillsFrame`). */}
      <div
        className={
          expanded
            ? "flex flex-1 flex-col"
            : "grid h-full min-h-min shrink-0 grid-rows-[auto_minmax(18rem,1fr)]"
        }
      >
        {expanded ? null : <HomeHero />}
        {/* Under the title, the registry's audio editor itself: what a user installs, working, flat against the frame as a preview shows it, the frame drawing its edges; its size is the grid's, never the waveform's, whose canvas takes the size it is given. */}
        <section
          aria-labelledby="home-editor"
          className={cn(
            "flex min-h-0 flex-col contain-size [&_.cn-audio-panel]:flex-1 [&_.cn-audio-panel]:rounded-none [&_.cn-audio-panel]:border-0 [&_.cn-audio-panel]:bg-transparent [&_[data-slot=waveform-control]]:shadow-none",
            expanded ? "flex-1" : "border-t"
          )}
          data-demo=""
        >
          <h2 className="sr-only" id="home-editor">
            Audio editor
          </h2>
          <BlockAudioEditor />
        </section>
      </div>
      {/* A hatched band between the editor and the rest of the page: the editor ends here. */}
      <div
        aria-hidden="true"
        className="h-6 shrink-0 border-y bg-[repeating-linear-gradient(-45deg,var(--border)_0_1px,transparent_1px_7px)]"
        hidden={expanded}
      />
      {/* Under it, the page in words, the library's figures with the components: what search engines and agents read without running it. */}
      {expanded ? null : (
        <HomeGuide guides={guides} primitives={primitives} spaces={spaces} />
      )}
    </>
  );
}
