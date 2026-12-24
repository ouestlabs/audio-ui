import { siteConfig } from "@/lib/config";
import { frameworkAddressOf } from "@/lib/docs/content/framework-paths";
import { getCategoryDocsDescription } from "@/lib/registry/core/registry";

const WHITESPACE = /\s+/g;

const CANONICAL_COMPONENT_DOC_SLUGS = [
  "compressor",
  "equalizer",
  "delay",
  "reverb",
  "filter",
  "distortion",
  "chorus",
  "pocket-synth",
  "poly-synth",
  "electric-piano",
  "fm-synth",
  "mono-synth",
  "organ",
  "string-machine",
  "tape-keys",
  "guitar",
  "drum-synth",
  "sampler",
  "wave-shaper",
  "utility",
  "limiter",
  "gate",
  "saturator",
  "phaser",
  "vibe",
  "auto-pan",
  "channel-eq",
  "unlimiter",
  "compander",
  "ducker",
  "expander",
  "binaural-panner",
  "stutter",
  "rotary",
  "bass-enhancer",
  "exciter",
  "frequency-shifter",
  "wah",
  "graphic-eq",
  "tilt-eq",
  "overdrive",
  "deesser",
  "multiband",
  "transient",
  "mid-side",
  "redux",
  "lofi",
  "envelope",
  "fader",
  "knob",
  "meter",
  "mixer",
  "device-chain",
  "rack",
  "needle-meter",
  "parameter-field",
  "slider-field",
  "choice-field",
  "switch-field",
  "select-field",
  "range-field",
  "text-field",
  "color-field",
  "action-field",
  "vector-field",
  "xy-field",
  "angle-field",
  "settings-panel",
  "monitor-field",
  "led",
  "lcd",
  "value-display",
  "rocker-switch",
  "pad",
  "piano",
  "piano-roll",
  "plot",
  "scrubber",
  "sequencer",
  "spectrum-analyzer",
  "arrangement",
  "audio-editor",
  "transport",
  "tuner",
  "waveform",
  "xypad",
  "scale-menu",
  "note-find",
  "note-edit-menu",
] as const;

export type CanonicalComponentDocSlug =
  (typeof CANONICAL_COMPONENT_DOC_SLUGS)[number];

export function getSiteUrl() {
  return siteConfig.url;
}

export function absoluteUrl(path: string) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return new URL(normalizedPath, `${getSiteUrl()}/`).toString();
}

/** A route's `head()`: the tags of the document's head, as TanStack Router takes them. */
export interface PageHead {
  links: Record<string, string>[];
  meta: Record<string, string>[];
}

/** What every page tells the crawlers: indexed, followed, with large previews. */
export const DEFAULT_ROBOTS =
  "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";

type PageMetadataOptions = {
  title: string;
  description: string;
  path: string;
  keywords?: readonly string[];
  /** The content of the robots tag, such as `"noindex"`. */
  robots?: string;
  type?: "website" | "article";
  titleSuffix?: string;
  /** Overrides the auto-generated /og image (e.g. a per-doc /og/docs/{slug} image). */
  image?: string;
};

function getSocialHandle(url: string) {
  try {
    const socialUrl = new URL(url);
    const [handle] = socialUrl.pathname.split("/").filter(Boolean);
    return handle ? `@${handle}` : undefined;
  } catch {
    // A malformed social URL has no handle to show.
  }
}

function getAbsoluteMetadataUrl(path: string) {
  return path.startsWith("http://") || path.startsWith("https://")
    ? path
    : absoluteUrl(path);
}

/** The tags that name the site's authors. */
export function getSiteAuthors(): Record<string, string>[] {
  return [
    { content: siteConfig.author.name, name: "author" },
    { content: siteConfig.name, name: "publisher" },
    { content: siteConfig.name, name: "creator" },
  ];
}

/** The Open Graph and Twitter tags of a page. */
export function buildPageSocialMetadata({
  title,
  description,
  path,
  type = "website",
  image,
}: Pick<
  PageMetadataOptions,
  "title" | "description" | "path" | "type" | "image"
>): Record<string, string>[] {
  // The page names its og:image itself, the home's image when it has none of its own.
  const imageUrl = getAbsoluteMetadataUrl(image ?? "/og/home.png");
  const twitterCreator = getSocialHandle(siteConfig.links.twitter);
  // The generated image is 1200×630; a page's own image has no known size.
  const imageSize = image
    ? []
    : [
        { content: "1200", property: "og:image:width" },
        { content: "630", property: "og:image:height" },
      ];

  return [
    { content: title, property: "og:title" },
    { content: description, property: "og:description" },
    { content: getAbsoluteMetadataUrl(path), property: "og:url" },
    { content: siteConfig.name, property: "og:site_name" },
    { content: siteConfig.metadata.locale, property: "og:locale" },
    { content: type, property: "og:type" },
    { content: imageUrl, property: "og:image" },
    ...imageSize,
    { content: "summary_large_image", name: "twitter:card" },
    { content: title, name: "twitter:title" },
    { content: description, name: "twitter:description" },
    { content: imageUrl, name: "twitter:image" },
    ...(twitterCreator
      ? [{ content: twitterCreator, name: "twitter:creator" }]
      : []),
  ];
}

/** The title, description, canonical address, alternates and social tags of a page. */
export function buildPageMetadata({
  title,
  description,
  path,
  keywords,
  robots,
  type = "website",
  titleSuffix,
  image,
}: PageMetadataOptions): PageHead {
  const resolvedTitle = titleSuffix ? `${title} - ${titleSuffix}` : title;

  return {
    links: [
      { href: getAbsoluteMetadataUrl(path), rel: "canonical" },
      {
        href: "/rss.xml",
        rel: "alternate",
        title: `${siteConfig.name} Docs`,
        type: "application/rss+xml",
      },
      {
        href: "/llms.txt",
        rel: "alternate",
        title: "llms.txt",
        type: "text/plain",
      },
      // Every docs page is also served as markdown, which agents read better than HTML.
      ...(path === "/docs" || path.startsWith("/docs/")
        ? [
            {
              href: path.replace("/docs", "/llm"),
              rel: "alternate",
              type: "text/markdown",
            },
          ]
        : []),
    ],
    meta: [
      { title: resolvedTitle },
      { content: description, name: "description" },
      ...(keywords ? [{ content: keywords.join(", "), name: "keywords" }] : []),
      ...(robots ? [{ content: robots, name: "robots" }] : []),
      ...buildPageSocialMetadata({
        description,
        image,
        path,
        title,
        type,
      }),
    ],
  };
}

export function isCanonicalComponentDoc(
  slug?: string
): slug is CanonicalComponentDocSlug {
  return !!slug && CANONICAL_COMPONENT_DOC_SLUGS.includes(slug as any);
}

function getGenericComponentDocDescription(label: string) {
  return `Install the open-source shadcn/ui ${label.toLowerCase()} component for React and Tailwind CSS with audio/ui examples, CLI setup, and API guidance.`;
}

export interface ComponentDocSeo {
  canonicalPath: string;
  description: string;
  /** Visible H1 and breadcrumb: the plain component label (e.g. "Knob") */
  displayTitle: string;
  /** Subtitle shown under the H1: the original MDX description, if any */
  leadDescription: string;
  shouldIndex: boolean;
  title: string;
}

/**
 * SEO + on-page copy for canonical component docs (`/docs/components/base/...`).
 */
export function getComponentDocSeo(
  slug: CanonicalComponentDocSlug,
  label: string,
  base: "base",
  docDescription?: string | null,
  /** The framework the page is read for, from its address: React's unless another is named. */
  framework?: { id: string; label: string } | null
): ComponentDocSeo {
  const ownPath = `/docs/components/${base}/${slug}`;
  const displayTitle = label;

  const docHook = docDescription?.trim() ?? "";
  const leadDescription = docHook || `${label} component for audio/ui.`;

  // Read for another framework, the page is its headless primitive: named for that framework, at that framework's address.
  if (framework && framework.id !== "react") {
    return {
      canonicalPath: frameworkAddressOf(ownPath, framework.id) ?? ownPath,
      description:
        `The headless ${label.toLowerCase()} primitive for ${framework.label}, copied into your project. ${docHook}`
          .replace(WHITESPACE, " ")
          .trim(),
      displayTitle,
      leadDescription,
      shouldIndex: true,
      title: `${label} component for ${framework.label}`,
    };
  }

  const registryDesc = getCategoryDocsDescription(slug);
  const title = `${label} component for React`;

  const description = registryDesc
    ? `${label} for React and Tailwind CSS, built on top of shadcn/ui. ${registryDesc}`
    : `${label} for React and Tailwind CSS, built on top of shadcn/ui. ${docHook || getGenericComponentDocDescription(label)}`;

  return {
    canonicalPath: ownPath,
    description: description.replace(WHITESPACE, " ").trim(),
    displayTitle,
    leadDescription,
    shouldIndex: true,
    title,
  };
}

type BreadcrumbItem = {
  name: string;
  path: string;
};

export interface FaqItem {
  answer: string;
  question: string;
}

/** Questions a page answers, as a schema.org FAQPage: the same text the page shows. */
export function buildFaqJsonLd(items: readonly FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      acceptedAnswer: { "@type": "Answer", text: item.answer },
      name: item.question,
    })),
  };
}

export function buildBreadcrumbJsonLd(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      item: absoluteUrl(item.path),
      name: item.name,
      position: index + 1,
    })),
  };
}

export function buildOrganizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${getSiteUrl()}/#organization`,
    // Where Ouest Labs is, as its maintainer gave it: no street.
    address: {
      "@type": "PostalAddress",
      addressCountry: "GN",
      addressLocality: "Conakry",
    },
    contactPoint: {
      "@type": "ContactPoint",
      availableLanguage: "en",
      contactType: "technical support",
      email: siteConfig.email,
      url: absoluteUrl("/contact"),
    },
    description:
      "audio/ui is an open-source project by Ouest Labs: accessible audio controls for React, Vue, Svelte and the web, published in a shadcn registry as headless primitives and as styled components for shadcn/ui, under the MIT license.",
    email: siteConfig.email,
    founder: { "@id": `${getSiteUrl()}/#author` },
    knowsAbout: [
      "React",
      "Web Audio API",
      "Audio user interfaces",
      "Accessibility",
      "shadcn/ui",
      "Tailwind CSS",
    ],
    logo: absoluteUrl("/icon.png"),
    name: siteConfig.name,
    sameAs: [siteConfig.links.github, siteConfig.links.twitter],
    url: getSiteUrl(),
  };
}

export function buildAuthorJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${getSiteUrl()}/#author`,
    jobTitle: "UX/UI developer",
    name: siteConfig.author.name,
    sameAs: [siteConfig.author.github, siteConfig.author.twitter],
    url: siteConfig.author.url,
  };
}

/** The npm package as software, so engines and agents can tie it to the repo, license and author. */
export function buildSoftwareJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareSourceCode",
    "@id": `${getSiteUrl()}/#software`,
    author: { "@id": `${getSiteUrl()}/#author` },
    codeRepository: siteConfig.links.github,
    description: siteConfig.description,
    license: "https://opensource.org/licenses/MIT",
    name: "audio/ui",
    programmingLanguage: "TypeScript",
    runtimePlatform: "React 19",
    sameAs: [siteConfig.links.npm],
    url: getSiteUrl(),
  };
}

export function buildWebSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${getSiteUrl()}/#website`,
    // How people type the name: search engines read these as the site's name too.
    alternateName: ["audio-ui", "Audio UI", "audio/ui component library"],
    description: siteConfig.description,
    inLanguage: "en",
    name: siteConfig.name,
    potentialAction: {
      "@type": "SearchAction",
      "query-input": "required name=search_term_string",
      target: absoluteUrl("/components?search={search_term_string}"),
    },
    publisher: { "@id": `${getSiteUrl()}/#organization` },
    url: getSiteUrl(),
  };
}
