// The set at a glance, to review a batch: every glyph by category at 24 and 48, on light and dark, with the rules
// it breaks written under it. Run: bun scripts/glyphs/preview.ts [names,…], then open scripts/glyphs/preview.html.
import { catalog } from "../../src/core/catalog.ts";
import { toSvg } from "../../src/core/draw.ts";
import type { Glyph } from "../../src/core/glyph.ts";
import * as glyphs from "../../src/core/glyphs.ts";
import { problems, SPEC } from "./spec.ts";

const byName = glyphs as Record<string, Glyph>;
const only = process.argv[2]?.split(",");
const entries = catalog.filter((entry) => !only || only.includes(entry.glyph));
const cell = (glyph: string, name: string, category: string) => {
  const shapes = byName[glyph] ?? [];
  const found = problems(shapes, glyph, category);
  return `<div class="c${found.length > 0 ? " f" : ""}"><div class="i">${toSvg(shapes, { size: 48 })}${toSvg(shapes, { size: 24 })}</div><b>${name}</b>${found.length > 0 ? `<i>${found.join(" · ")}</i>` : ""}</div>`;
};
const section = (theme: string) =>
  `<section class="${theme}">${[...new Set(entries.map((e) => e.category))]
    .map(
      (category) =>
        `<h2>${category}</h2><div class="g">${entries
          .filter((e) => e.category === category)
          .map((e) => cell(e.glyph, e.name, e.category))
          .join("")}</div>`
    )
    .join("")}</section>`;
const broken = entries.filter(
  (e) => problems(byName[e.glyph] ?? [], e.glyph, e.category).length > 0
);
await Bun.write(
  new URL("preview.html", import.meta.url),
  `<!doctype html><meta charset="utf-8"><title>${SPEC.name}</title><style>
body{margin:0;font:12px system-ui;--icon-accent:#1e88e5;--icon-record:#e53935}header{padding:16px 24px;background:#111;color:#eee}
section{padding:8px 24px 16px}.light{background:#fafafa;color:#111}.dark{background:#141414;color:#eee;--icon-accent:#4cc3f0;--icon-record:#f05252}
h2{font:600 13px system-ui;margin:14px 0 6px}.g{display:flex;flex-wrap:wrap;gap:6px}
.c{width:118px;padding:8px 6px;border-radius:8px;border:1px solid #8882;display:flex;flex-direction:column;align-items:center;gap:4px}.c.f{border-color:#e5393566}
.i{display:flex;align-items:center;gap:10px}b{font:500 11px ui-monospace,monospace}i{font:10px ui-monospace,monospace;color:#e53935;text-align:center}</style>
<header><b>${SPEC.name}</b>: ${entries.length} glyphs, ${broken.length} breaking the spec. Grid ${SPEC.grid}, field ${SPEC.field.join(" to ")}, ink within ${SPEC.ink.join(" to ")}, widths ${Object.values(SPEC.widths).join(" / ")}, dots ${SPEC.dots.join(" / ")}, radii ${SPEC.radii.join(" / ")}, weight ${SPEC.weight.join(" to ")}.</header>
${section("light")}${section("dark")}`
);
console.log(`${entries.length} glyphs, ${broken.length} breaking the spec`);
