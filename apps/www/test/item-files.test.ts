import { expect, test } from "bun:test";
import { expandItemFiles, shownFiles } from "@/lib/docs/content/item-files";

const DOCS = `${import.meta.dir}/../src/content/docs`;

test("a primitive's files are its own, then its adapter's", () => {
  const { paths } = shownFiles({ name: "knob-react", part: "primitive" });
  expect(paths).toContain("components/audio-ui/knob/core.ts");
  expect(shownFiles({ name: "knob-react", part: "adapter" })).toEqual({
    paths: ["components/audio-ui/knob/react.tsx"],
    start: paths.length,
  });
});

test("the markdown lists the files the page shows, and where their code is", () => {
  const text = expandItemFiles('<ItemFiles name="knob-vue" under="src/" />');
  expect(text).toContain("- `src/components/audio-ui/knob/vue.ts`");
  expect(text).toContain(
    "https://www.audio-ui.dev/r/styles/ui-sdk-nova/knob-vue.json"
  );
  expect(
    expandItemFiles('<ItemFiles name="note-edit-menu" to={1} />')
  ).toContain("note-edit-menu");
});

test("no page keeps the tag, or lists nothing for it", async () => {
  const wrong: string[] = [];
  for await (const file of new Bun.Glob("**/*.mdx").scan(DOCS)) {
    const text = await Bun.file(`${DOCS}/${file}`).text();
    if (text.includes("<ItemFiles")) {
      const expanded = expandItemFiles(text);
      if (
        expanded.includes("<ItemFiles") ||
        expanded.includes("\n\n\nThe code of")
      ) {
        wrong.push(file);
      }
      for (const [tag] of text.matchAll(/<ItemFiles[^>]*>/g)) {
        if (!expandItemFiles(tag).startsWith("- ")) {
          wrong.push(`${file}: ${tag}`);
        }
      }
    }
  }
  expect(wrong).toEqual([]);
});
