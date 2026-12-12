import { glyphs, toSvg } from "@audio-ui/icons";
import type { IconEntry } from "@audio-ui/icons/catalog";
import { ChevronDownIcon, icons } from "@audio-ui/icons/react";
import * as React from "react";
import {
  ICON_SIZES,
  type IconSize,
  useIcons,
} from "@/components/icons/icons-context";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import { useFramework } from "@/hooks/use-framework";
import { useIsMac } from "@/hooks/use-is-mac";
import type { FrameworkId } from "@/lib/docs/content/frameworks";
import { cn } from "@/lib/utils";

const COPIED_MS = 1500;

/** Glyphs whose name a file cannot declare as it is: a reserved word, or the page's `window`. */
const RESERVED = new Set(["package", "window"]);

/** The name a file gives a glyph it imports: its own, or `<name>Glyph` where that one is taken. */
const localOf = (entry: IconEntry) =>
  RESERVED.has(entry.glyph) ? `${entry.glyph}Glyph` : entry.glyph;

/** The lines that bring an icon into a file of each framework, as the usage page writes them. */
function importOf(entry: IconEntry, framework: FrameworkId) {
  if (framework === "react") {
    return `import { ${entry.component} } from "@audio-ui/icons/react";`;
  }
  const local = localOf(entry);
  const glyph = `import { ${local === entry.glyph ? local : `${entry.glyph} as ${local}`} } from "@audio-ui/icons/glyphs";`;
  if (framework === "vue") {
    return `${glyph}\nimport { iconVNode } from "@audio-ui/icons/vue";`;
  }
  if (framework === "svelte") {
    return `import { toSvg } from "@audio-ui/icons";\n${glyph}`;
  }
  return `${glyph}\nimport { iconElement } from "@audio-ui/icons/dom";`;
}

/** The code that draws an icon in each framework at a size, its import above it. */
function usageOf(entry: IconEntry, framework: FrameworkId, size: IconSize) {
  const glyph = localOf(entry);
  if (framework === "react") {
    return `${importOf(entry, framework)}\n\n<${entry.component} size={${size}} />`;
  }
  if (framework === "vue") {
    return `${importOf(entry, framework)}\n\nconst ${entry.component} = () => iconVNode(${glyph}, { size: ${size} });`;
  }
  if (framework === "svelte") {
    return `<script>\n  ${importOf(entry, framework).replaceAll("\n", "\n  ")}\n</script>\n\n{@html toSvg(${glyph}, { size: ${size} })}`;
  }
  return `${importOf(entry, framework)}\n\nelement.append(iconElement(${glyph}, { size: ${size} }));`;
}

/** Whether a key press asks to copy the icon: the copy keys, with no text selected and no field being typed in. */
function asksToCopy(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null;
  return (
    event.key.toLowerCase() === "c" &&
    (event.metaKey || event.ctrlKey) &&
    !(event.altKey || event.shiftKey) &&
    !(
      target?.isContentEditable ||
      ["INPUT", "TEXTAREA"].includes(target?.tagName ?? "")
    ) &&
    !window.getSelection()?.toString()
  );
}

function download(name: string, svg: string) {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/** A choice's name over its control, as the customizer's rows read. */
function Choice({
  children,
  label,
}: {
  children: React.ReactNode;
  label: string;
}) {
  return (
    <div className="flex flex-col gap-1.5 p-2">
      <p className="text-site-muted-foreground text-xs">{label}</p>
      {children}
    </div>
  );
}

function SizePick({
  active,
  onPick,
  size,
}: {
  active: boolean;
  onPick: (size: IconSize) => void;
  size: IconSize;
}) {
  const pick = React.useCallback(() => onPick(size), [onPick, size]);
  return (
    <button
      aria-pressed={active}
      className={cn(
        "h-8 flex-1 rounded-md border border-transparent font-medium text-site-muted-foreground text-xs tabular-nums outline-none transition-colors hover:text-site-foreground focus-visible:ring-2 focus-visible:ring-site-foreground/40",
        active && "border-site-border bg-site-background text-site-foreground"
      )}
      onClick={pick}
      type="button"
    >
      {size}
    </button>
  );
}

function Keyword({
  onSearch,
  word,
}: {
  onSearch: (word: string) => void;
  word: string;
}) {
  const search = React.useCallback(() => onSearch(word), [onSearch, word]);
  return (
    <button
      className="rounded-md bg-site-muted px-1.5 py-0.5 text-site-muted-foreground text-xs outline-none transition-colors hover:text-site-foreground focus-visible:ring-2 focus-visible:ring-site-foreground/40"
      onClick={search}
      type="button"
    >
      {word}
    </button>
  );
}

/** A way to copy the icon's code, in the menu of the panel. */
function CopyItem({
  label,
  onCopy,
  text,
}: {
  label: string;
  onCopy: (text: string, what: string) => void;
  text: string;
}) {
  const copy = React.useCallback(
    () => onCopy(text, `${label} copied`),
    [label, onCopy, text]
  );
  return <DropdownMenuItem onClick={copy}>{label}</DropdownMenuItem>;
}

/**
 * The customizer of the icons' page: the icon picked, drawn large, the size
 * every icon is drawn at, its keywords, which search for more like it, and its
 * SVG to copy or save at that size, or the code that draws it in the reader's
 * framework. The copy keys copy its SVG when no text is selected.
 */
export function IconPanel() {
  const { active } = useIcons();
  return active ? <IconDetails entry={active} /> : null;
}

function IconDetails({ entry }: { entry: IconEntry }) {
  const { setQuery, setSize, size } = useIcons();
  const [copied, setCopied] = React.useState("");
  const timer = React.useRef<number | undefined>(undefined);
  // The name the reader's code writes: the component in React, the glyph elsewhere.
  const [chosen] = useFramework();
  const framework = chosen ?? "react";
  const isMac = useIsMac();

  const flash = React.useCallback((what: string) => {
    setCopied(what);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(""), COPIED_MS);
  }, []);
  const copy = React.useCallback(
    async (text: string, what: string) => {
      try {
        await navigator.clipboard.writeText(text);
        flash(what);
      } catch {
        flash("Copy failed");
      }
    },
    [flash]
  );

  const Icon = icons[entry.name as keyof typeof icons];
  const svg = toSvg(glyphs[entry.glyph], { size });
  const name = framework === "react" ? entry.component : entry.glyph;
  const copySvg = React.useCallback(() => copy(svg, "SVG copied"), [copy, svg]);
  const codeCopied = ["Usage copied", "Import copied", "Name copied"].includes(
    copied
  );

  React.useEffect(() => {
    const copyKeys = (event: KeyboardEvent) => {
      if (asksToCopy(event)) {
        event.preventDefault();
        copySvg();
      }
    };
    window.addEventListener("keydown", copyKeys);
    return () => window.removeEventListener("keydown", copyKeys);
  }, [copySvg]);
  const save = React.useCallback(() => {
    download(`${entry.name}.svg`, svg);
    flash("Saved");
  }, [entry.name, flash, svg]);

  return (
    <section
      aria-label={`${entry.name} icon`}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="scroll-fade-y no-scrollbar min-h-0 flex-1 overflow-y-auto p-2">
        <div className="flex flex-col gap-3 p-2">
          <div className="flex h-32 items-center justify-center rounded-lg bg-site-muted text-site-foreground">
            <Icon className="size-16" />
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 className="truncate font-medium font-site-heading text-base">
              {entry.name}
            </h2>
            <p className="truncate text-site-muted-foreground text-xs">
              {entry.category} · <code>{name}</code>
            </p>
          </div>
        </div>
        <Choice label="Size">
          <div
            aria-label="Size"
            className="flex gap-1 rounded-lg bg-site-muted p-1"
            role="group"
          >
            {ICON_SIZES.map((item) => (
              <SizePick
                active={item === size}
                key={item}
                onPick={setSize}
                size={item}
              />
            ))}
          </div>
        </Choice>
        <Choice label="Keywords">
          <div className="flex flex-wrap gap-1">
            {entry.keywords.map((word) => (
              <Keyword key={word} onSearch={setQuery} word={word} />
            ))}
          </div>
        </Choice>
      </div>
      <div className="mt-auto flex shrink-0 flex-col gap-1.5 p-3">
        <Button onClick={copySvg} size="sm">
          {copied === "SVG copied" ? "Copied" : "Copy SVG"}
          <Kbd className="bg-primary-foreground/15 text-primary-foreground">
            {isMac ? "⌘C" : "Ctrl C"}
          </Kbd>
        </Button>
        <div className="flex gap-1.5">
          <Button className="flex-1" onClick={save} size="sm" variant="outline">
            {copied === "Saved" ? "Saved" : "Download"}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button className="flex-1" size="sm" variant="outline" />}
            >
              {codeCopied ? "Copied" : "Copy code"}
              <ChevronDownIcon aria-hidden="true" className="size-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40" side="top">
              <CopyItem
                label="Usage"
                onCopy={copy}
                text={usageOf(entry, framework, size)}
              />
              <CopyItem
                label="Import"
                onCopy={copy}
                text={importOf(entry, framework)}
              />
              <CopyItem label="Name" onCopy={copy} text={name} />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <span aria-live="polite" className="sr-only" role="status">
          {copied}
        </span>
      </div>
    </section>
  );
}
