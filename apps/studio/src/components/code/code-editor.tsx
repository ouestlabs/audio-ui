import type { ComponentProps } from "react";
import { type Language, Tokens } from "@/components/code/code-block";
import { CodeField } from "@/components/code/code-field";
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from "@/components/ui/scroll-area";

/** What the highlighted copy and the field share, so their letters fall on each other. */
const METRICS =
  "col-start-1 row-start-1 p-3 font-mono text-xs break-words whitespace-pre-wrap";

/**
 * A field for code, highlighted as it is typed: the text field sits over a
 * highlighted copy of its value. Put it in a `Field`, whose label names it.
 */
export function CodeEditor({
  lang,
  value,
  ...props
}: Omit<ComponentProps<typeof CodeField>, "className" | "value" | "variant"> & {
  lang: Language;
  value: string;
}) {
  return (
    <ScrollArea className="min-h-0 flex-1">
      <ScrollAreaViewport className="scroll-fade">
        <ScrollAreaContent className="grid min-h-full grid-cols-1">
          <pre
            aria-hidden
            className={METRICS}
            data-slot="code-editor-highlight"
          >
            <Tokens code={value} lang={lang} />{" "}
          </pre>
          <CodeField
            autoCapitalize="off"
            autoCorrect="off"
            className={METRICS}
            spellCheck={false}
            value={value}
            variant="overlay"
            {...props}
          />
        </ScrollAreaContent>
      </ScrollAreaViewport>
      <ScrollAreaScrollbar orientation="vertical">
        <ScrollAreaThumb />
      </ScrollAreaScrollbar>
    </ScrollArea>
  );
}
