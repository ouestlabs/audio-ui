import { cn } from "cn";
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaCorner,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from "@/components/ui/scroll-area";
import { highlighter } from "@/lib/site/highlight";

export type Language = "json" | "tsx";

/** The highlighted text of `code`, each token keyed by where it starts in the code. */
export function Tokens({ code, lang }: { code: string; lang: Language }) {
  const { tokens } = highlighter.tokenize(code, { lang });
  let offset = 0;
  return tokens.map((token) => {
    const at = offset;
    offset += token.value.length;
    return token.className ? (
      <span className={`th-token th-${token.className}`} key={at}>
        {token.value}
      </span>
    ) : (
      token.value
    );
  });
}

/** Highlighted code in a scrolling region named by `aria-label`, wrapped or scrolling sideways. */
export function CodeBlock({
  "aria-label": label,
  code,
  lang,
  wrap = false,
}: {
  "aria-label": string;
  code: string;
  lang: Language;
  wrap?: boolean;
}) {
  return (
    <ScrollArea className="min-h-0 flex-1">
      <ScrollAreaViewport
        aria-label={label}
        className="scroll-fade"
        render={<section />}
      >
        <ScrollAreaContent
          className={cn(
            "p-3 font-mono text-xs",
            wrap
              ? "whitespace-pre-wrap [overflow-wrap:anywhere]"
              : "whitespace-pre"
          )}
          render={<pre />}
        >
          <code>
            <Tokens code={code} lang={lang} />
          </code>
        </ScrollAreaContent>
      </ScrollAreaViewport>
      <ScrollAreaScrollbar orientation="vertical">
        <ScrollAreaThumb />
      </ScrollAreaScrollbar>
      {wrap ? null : (
        <ScrollAreaScrollbar orientation="horizontal">
          <ScrollAreaThumb />
        </ScrollAreaScrollbar>
      )}
      <ScrollAreaCorner />
    </ScrollArea>
  );
}
