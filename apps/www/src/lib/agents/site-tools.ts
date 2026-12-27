import { z } from "zod";
import { SKINS, type SkinId } from "@/hooks/use-skin";
import {
  fitText,
  pickSection,
  sectionNames,
  sectionSlug,
} from "@/lib/agents/doc-sections";
import { type PageTool, publishTools } from "@/lib/agents/page-tools";
import { siteConfig } from "@/lib/config";
import { FONTS } from "@/lib/design-system/fonts";
import {
  getPresetCode,
  type PRESET_KEYS,
  parsePresetInput,
  readPresetCode,
} from "@/lib/design-system/preset-code";
import { projectCommand } from "@/lib/design-system/project-code";
import { under } from "@/lib/docs/content/framework-paths";
import { FRAMEWORKS, type FrameworkId } from "@/lib/docs/content/frameworks";
import {
  BASE_COLORS,
  type DesignSystemConfig,
  iconLibraries,
  MENU_ACCENTS,
  MENU_COLORS,
  RADII,
  STYLES,
  THEMES,
} from "@/registry/config";

/**
 * The tools that move the site for the reader, given to the agent of their
 * browser (WebMCP): the page shown, the framework it is read for and the
 * design it is drawn in. Each does what a click of the reader does, and is
 * kept as theirs is.
 */

type Design = Pick<DesignSystemConfig, (typeof PRESET_KEYS)[number]>;

/** What the tools need of the site. What changes it is over once the page shows it. */
export interface Site {
  /** The address the reader sees. */
  address: () => string;
  chooseFramework: (framework: FrameworkId) => Promise<void>;
  /** The design on screen, as its choices allow one another. */
  design: () => Design;
  /** The framework the page is read for. */
  framework: () => FrameworkId;
  /** Goes to a page of the site; false, and nowhere, when there is none. */
  open: (address: URL) => Promise<boolean>;
  /** The page's own address, the same whatever framework it is read for. */
  page: () => string;
  /** Goes to an element of the page. */
  scrollTo: (id: string) => Promise<void>;
  setDesign: (choices: Partial<Design>) => Promise<void>;
  setSkin: (skin: SkinId) => Promise<void>;
  /** The skin the components are drawn in, a preference apart from the design. */
  skin: () => SkinId;
}

/** The command a page gives React to install what it is about, and the one it gives the others. */
const INSTALL_REACT = /^npx shadcn@latest add [^#\n]+/m;
const INSTALL_OTHERS = /^npx @audio-ui\/cli add [^#\n]+/m;

/** What an agent is told of the page on screen, and its markdown when it is one of the docs'. */
async function readPage(site: Site) {
  const framework = site.framework();
  const page = site.page();
  const shown = { address: site.address(), framework };
  if (!under(page, "/docs")) {
    return { shown };
  }
  const response = await fetch(page.replace("/docs", "/llm"));
  if (!response.ok) {
    throw new Error(`The markdown of ${page} did not come.`);
  }
  const markdown = await response.text();
  const [install] =
    markdown.match(framework === "react" ? INSTALL_REACT : INSTALL_OTHERS) ??
    [];
  return {
    markdown,
    shown: {
      ...shown,
      install: install?.trim(),
      sections: sectionNames(markdown),
    },
  };
}

/** The heading of a section on screen, by the name the page's markdown gives it. */
const headingOf = (section: string) =>
  [...document.querySelectorAll("[data-doc] h2[id]")].find(
    ({ textContent }) => sectionSlug(textContent) === sectionSlug(section)
  );

/** A tool whose input is checked before it runs: what is wrong with it is its answer. */
const tool = <Input extends z.ZodObject>({
  input,
  readOnly = false,
  run,
  ...named
}: {
  description: string;
  input: Input;
  name: string;
  readOnly?: boolean;
  run: (input: z.infer<Input>) => Promise<unknown>;
  title: string;
}): PageTool => ({
  ...named,
  annotations: { readOnlyHint: readOnly },
  execute: async (given) => {
    try {
      const read = input.safeParse(given);
      return read.success
        ? await run(read.data)
        : { error: z.prettifyError(read.error) };
    } catch (error) {
      return { error: String(error) };
    }
  },
  inputSchema: z.toJSONSchema(input),
});

const SECTION = z
  .string()
  .optional()
  .describe(
    "One of the page's sections, as `sections` names them, e.g. 'installation'."
  );

const openPage = (site: Site) =>
  tool({
    description:
      "Open a page of the Audio UI site for the person, at one of its sections if you name one. Takes a path such as /docs/components/base/knob, or the `docs` address list_components gives. Returns the address now on screen, the framework the page is read for, the command that installs what it is about, and its sections.",
    input: z.strictObject({
      address: z
        .string()
        .describe("The page's path or address, on this site alone."),
      section: SECTION,
    }),
    name: "open_page",
    run: async ({ address, section }) => {
      const url = new URL(address, location.origin);
      const ours = [location.host, new URL(siteConfig.url).host];
      if (!(ours.includes(url.host) && (await site.open(url)))) {
        return {
          error: `This site has no page at ${address}. list_components gives the address of each component's.`,
        };
      }
      const heading = section && headingOf(section);
      if (heading) {
        await site.scrollTo(heading.id);
      }
      const { shown } = await readPage(site);
      return section && !heading
        ? { ...shown, note: `The page has no section '${section}'.` }
        : shown;
    },
    title: "Open a page",
  });

const readPageTool = (site: Site) =>
  tool({
    description:
      "Read the page on screen as markdown, whole or one of its sections: what the person is looking at. Returns its address, the framework it is read for, the command that installs what it is about, its sections and the markdown. A long page is cut, and says which sections to ask for. Only the pages of the docs have markdown.",
    input: z.strictObject({ section: SECTION }),
    name: "read_page",
    readOnly: true,
    run: async ({ section }) => {
      const page = await readPage(site);
      if (page.markdown === undefined) {
        return {
          error:
            "Only the pages of the docs have markdown: open one with open_page.",
        };
      }
      const { markdown, shown } = page;
      const sections = shown.sections.join(", ");
      const text = section
        ? pickSection(markdown, sectionSlug(section))
        : fitText(markdown, ` Ask for a section: ${sections}.`);
      return text === undefined
        ? {
            error: `The page has no section '${section}'. Sections: ${sections}.`,
          }
        : { ...shown, markdown: section ? fitText(text) : text };
    },
    title: "Read the page",
  });

const setFramework = (site: Site) =>
  tool({
    description:
      "Choose the framework the docs are read for: their code, their install commands and the pages listed. It is kept for the person's next visits, as when they choose it themselves. A page made for React alone leaves for the docs' first page. Returns the address now on screen, with the install command for the framework.",
    input: z.strictObject({
      framework: z
        .enum(FRAMEWORKS.map(({ id }) => id))
        .describe("web is plain HTML with custom elements."),
    }),
    name: "set_framework",
    run: async ({ framework }) => {
      await site.chooseFramework(framework);
      return (await readPage(site)).shown;
    },
    title: "Choose the framework",
  });

const FONT_NAMES = FONTS.map(({ value }) => value);

const DESIGN_INPUT = z.strictObject({
  baseColor: z.enum(BASE_COLORS.map(({ name }) => name)).optional(),
  font: z.enum(FONT_NAMES).optional().describe("The text's font."),
  fontHeading: z
    .enum(["inherit", ...FONT_NAMES])
    .optional()
    .describe("The headings' font; inherit takes the text's."),
  iconLibrary: z
    .enum(Object.values(iconLibraries).map(({ name }) => name))
    .optional(),
  menuAccent: z.enum(MENU_ACCENTS.map(({ value }) => value)).optional(),
  menuColor: z.enum(MENU_COLORS.map(({ value }) => value)).optional(),
  preset: z
    .string()
    .optional()
    .describe(
      "A preset code, as previousPreset gives one. A choice given with it wins."
    ),
  radius: z.enum(RADII.map(({ name }) => name)).optional(),
  skin: z
    .enum(SKINS.map(({ id }) => id))
    .optional()
    .describe(
      "The material the audio components are made of; digital is none. It is no part of a preset."
    ),
  style: z
    .enum(STYLES.map(({ name }) => name))
    .optional()
    .describe("The shapes and spacing of every component."),
  theme: z
    .enum(THEMES.map(({ name }) => name))
    .optional()
    .describe("The accent color."),
});

const NOT_LETTERS = /[^a-z]/g;

/** The tool that sets a choice of the customizer, by the name its menu shows: `Base Color` is `baseColor`, and `Heading` is `fontHeading`. */
export function toolForChoice(name: string) {
  const wanted = name.toLowerCase().replace(NOT_LETTERS, "");
  const isChoice = Object.keys(DESIGN_INPUT.shape).some((key) =>
    key.toLowerCase().endsWith(wanted)
  );
  return wanted && isChoice ? "set_design" : undefined;
}

const setDesign = (site: Site) =>
  tool({
    description:
      "Set the design the site and its components are drawn in: any of the choices below, or a preset code, which holds them all but the skin. It is kept for the person's next visits, as when they choose it themselves. Some choices rule out others (a square style has no radius, the theme of a base color goes with that base color alone), so read in the answer what is drawn. Returns the design on screen, its preset code, the command that starts a project with it, and previousPreset and previousSkin, which put the design back as it was. With no choice, changes nothing and returns the design.",
    input: DESIGN_INPUT,
    name: "set_design",
    run: async ({ preset, skin, ...choices }) => {
      const code = preset === undefined ? null : parsePresetInput(preset);
      if (preset !== undefined && code === null) {
        return { error: `'${preset}' is not a preset code.` };
      }
      const previousPreset = getPresetCode(site.design());
      const previousSkin = site.skin();
      const next = { ...(code ? readPresetCode(code) : {}), ...choices };
      if (Object.keys(next).length > 0) {
        await site.setDesign(next);
      }
      if (skin) {
        await site.setSkin(skin);
      }
      const design = site.design();
      const shown = getPresetCode(design);
      return {
        command: projectCommand(site.framework(), {
          preset: shown,
          skin: site.skin(),
          style: design.style,
        }),
        design,
        preset: shown,
        previousPreset,
        previousSkin,
        skin: site.skin(),
      };
    },
    title: "Set the design",
  });

/** Publishes the tools that move the site, until `signal` aborts. */
export const publishSiteTools = (site: Site, signal: AbortSignal) =>
  publishTools(
    [openPage, readPageTool, setFramework, setDesign].map((make) => make(site)),
    signal
  );
