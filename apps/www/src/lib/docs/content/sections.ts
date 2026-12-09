/**
 * The site's sections, in the order of the layers: the Docs (what the reader
 * learns first: getting started, the guides and the hooks and libraries they
 * use), the models (what a control changes), the engine (what makes and
 * times the sound, and WebGL, which draws it), the components (the
 * primitives, styled and put together in blocks) and the icons.
 * The switcher at the top of the sidebar lists them. A section gathers top-level folders of the
 * content whatever their addresses, so a component page keeps its URL under
 * the Registry.
 */
export const DOCS_SECTIONS = [
  {
    description: "Get started, guides, hooks and libraries",
    folders: ["(root)", "guides", "hooks", "lib"],
    href: "/docs",
    id: "docs",
    label: "Docs",
  },
  {
    description: "What a control changes, with no view",
    folders: ["models"],
    href: "/docs/models",
    id: "models",
    label: "Models",
  },
  {
    description: "What makes and times the sound",
    folders: ["engine", "webgl"],
    href: "/docs/engine",
    id: "engine",
    label: "Engine",
  },
  {
    description: "Primitives, styled components and blocks",
    folders: ["components", "(overview)"],
    href: "/docs/components",
    id: "registry",
    label: "Components",
  },
  {
    description: "Audio glyphs, in four weights",
    folders: ["icons"],
    href: "/icons",
    id: "icons",
    label: "Icons",
  },
] as const;

export type DocsSection = (typeof DOCS_SECTIONS)[number];
export type DocsSectionId = DocsSection["id"];

/** The section a top-level folder of the content belongs to, by its id or its last segment; the Docs for one no section names. */
export function sectionOfFolder(folder: string): DocsSectionId {
  const name = folder.split("/").at(-1) ?? folder;
  return (
    DOCS_SECTIONS.find((section) =>
      (section.folders as readonly string[]).some(
        (each) => each === folder || each === name
      )
    )?.id ?? "docs"
  );
}

/** The section an address is in when no page of the tree says so: the one whose landing page it is under, the Docs otherwise. */
export function sectionOfPath(pathname: string): DocsSectionId {
  const under = DOCS_SECTIONS.filter(
    (section) =>
      section.href !== "/docs" &&
      (pathname === section.href || pathname.startsWith(`${section.href}/`))
  );
  return under[0]?.id ?? "docs";
}
