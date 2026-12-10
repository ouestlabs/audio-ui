import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { catalog, glyphs, toSvg } from "../../core/index.ts";
import * as icons from "./index.tsx";
import { CurveIcon } from "./index.tsx";

const components = Object.entries(icons).filter(
  ([name]) =>
    name.endsWith("Icon") &&
    !["createIcon", "CurveIcon", "GlyphIcon"].includes(name)
) as [string, (props: icons.IconProps) => React.JSX.Element][];

const square = (input: number) => input * input;
const STROKE = /stroke-width="([\d.]+)"/;
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const byComponent = new Map(components);

describe("icons", () => {
  test("every glyph has an icon, and every icon a glyph", () => {
    expect(components.length).toBe(Object.keys(glyphs).length);
  });

  for (const [name, Icon] of components) {
    test(`${name} draws on the 24 grid`, () => {
      const markup = renderToStaticMarkup(<Icon />);
      expect(markup).toContain('viewBox="0 0 24 24"');
      expect(markup).toContain('stroke-width="1.5"');
    });
  }

  test("an accent is a style React takes, with the text's colour where no variable is set", () => {
    expect(renderToStaticMarkup(<icons.KnobIcon />)).toContain(
      'style="stroke:var(--icon-accent, currentColor)"'
    );
    expect(renderToStaticMarkup(<icons.RecordIcon />)).toContain(
      'style="fill:var(--icon-record, currentColor)"'
    );
  });

  test("size sets the width and the height", () => {
    const markup = renderToStaticMarkup(<icons.SparklesIcon size={20} />);
    expect(markup).toContain('width="20"');
    expect(markup).toContain('height="20"');
  });

  test("the catalog lists every glyph once, in a category, with its icon", () => {
    expect(catalog.map((item) => item.glyph as string).sort()).toEqual(
      Object.keys(glyphs).sort()
    );
    for (const item of catalog) {
      const Icon = icons.icons[item.name as keyof typeof icons.icons];
      expect(renderToStaticMarkup(<Icon />)).toContain("<svg");
      expect(byComponent.get(item.component)).toBe(Icon);
    }
  });

  test("a name is kebab-case, its glyph and its component the same words", () => {
    for (const item of catalog) {
      expect(item.name).toMatch(KEBAB);
      const words = item.name.split("-");
      expect(item.glyph.toLowerCase()).toBe(words.join(""));
      expect(item.component).toBe(
        `${words.map((word) => word[0]?.toUpperCase() + word.slice(1)).join("")}Icon`
      );
    }
  });

  test("toSvg draws what the icon renders", () => {
    for (const item of catalog) {
      const Icon = icons.icons[item.name as keyof typeof icons.icons];
      const text = toSvg(glyphs[item.glyph]);
      const markup = renderToStaticMarkup(<Icon />);
      // The same shapes, in the same order.
      const draws = (source: string) =>
        [...source.matchAll(/ d="([^"]+)"/g)].map((match) => match[1]);
      expect(draws(text)).toEqual(draws(markup));
      const strokeOf = (source: string) => source.match(STROKE)?.[1];
      expect(strokeOf(text)).toBe(strokeOf(markup));
      expect(text.includes("<mask")).toBe(markup.includes("<mask"));
      expect(text.includes("opacity")).toBe(markup.includes("opacity"));
    }
  });

  test("CurveIcon draws a function in the same svg as the other icons", () => {
    const markup = renderToStaticMarkup(<CurveIcon shape={square} />);
    expect(markup).toContain('viewBox="0 0 24 24"');
    expect(markup).toContain('stroke-width="1.75"');
    expect(markup).toContain('d="M2 ');
  });
});
