import * as React from "react";
import { HighlightedCode } from "@/components/code/block/highlighted-code";
import { CopyButton } from "@/components/code/copy/copy-button";
import { getIconForLanguageExtension } from "@/components/site/icons";
import { useConfig } from "@/hooks/use-config";
import { type CodeLook, codeInLook, readItemCode } from "@/lib/code/item-code";
import { cn } from "@/lib/utils";
import type { IconLibraryName } from "@/registry/config";

const DEFAULT_STYLE_NAME = "ui-sdk-nova";

export interface ComponentSourceProps {
  className?: string;
  code?: string;
  eventName?: "copy_component_code";
  /** Which file of the registry item to show, when it installs several. @default 0 */
  file?: number;
  /** Loads the code and reports it to `onCode`, but shows nothing: for a panel not opened yet, whose highlighted code would be thousands of elements no one sees. */
  hidden?: boolean;
  iconLibrary?: IconLibraryName;
  language?: string;
  maxLines?: number;
  name?: string;
  /** Called with the code shown, once it is loaded: for a bar drawn outside it. */
  onCode?: (code: string) => void;
  showCopyButton?: boolean;
  src?: string;
  styleName?: string;
  title?: string;
}

/** The file of the item, or `code` with no item or one that does not load. */
async function loadSource(
  look: CodeLook,
  file: number,
  name?: string,
  code?: string
) {
  if (name) {
    try {
      return await readItemCode(name, file, look);
    } catch (error) {
      console.error("Error fetching registry item:", error);
    }
  }
  return code && codeInLook(code, look);
}

export function ComponentSource({
  name,
  src,
  file = 0,
  hidden = false,
  title,
  language,
  className,
  styleName = DEFAULT_STYLE_NAME,
  iconLibrary,
  maxLines,
  code: initialCode,
  eventName,
  onCode,
  showCopyButton = true,
}: React.ComponentProps<"div"> & ComponentSourceProps) {
  const [config] = useConfig();

  // The code to show, once it is transformed for the style: nothing shows before.
  const [code, setCode] = React.useState<string | undefined>();
  const [isLoading, setIsLoading] = React.useState(!initialCode);

  React.useEffect(() => {
    let isMounted = true;

    async function loadCode() {
      setIsLoading(true);
      if (name && styleName.includes("undefined")) {
        return;
      }

      const loaded = await loadSource(
        { iconLibrary, styleName },
        file,
        name,
        initialCode
      );
      if (!isMounted) {
        return;
      }

      if (!loaded && src) {
        console.warn("src prop is not supported in client component");
      }

      if (loaded) {
        setCode(
          maxLines ? loaded.split("\n").slice(0, maxLines).join("\n") : loaded
        );
      }
      setIsLoading(false);
    }

    loadCode();

    return () => {
      isMounted = false;
    };
  }, [name, src, file, initialCode, styleName, iconLibrary, maxLines]);

  React.useEffect(() => {
    if (code) {
      onCode?.(code);
    }
  }, [code, onCode]);

  if (hidden) {
    return null;
  }

  if (isLoading) {
    // The room the code takes, with nothing moving in it.
    return <div aria-hidden="true" className={cn("min-h-24", className)} />;
  }

  if (!code) {
    return null;
  }

  const lang = language ?? title?.split(".").pop() ?? "tsx";

  const effectiveEventName = eventName ?? "copy_component_code";

  return (
    <div className={cn("relative", className)}>
      <ComponentCode
        code={code}
        config={config}
        eventName={effectiveEventName}
        language={lang}
        name={name}
        showCopyButton={showCopyButton}
        title={title}
      />
    </div>
  );
}

function ComponentCode({
  code,
  language,
  title,
  eventName,
  name,
  config,
  showCopyButton,
}: {
  code: string;
  language: string;
  title: string | undefined;
  eventName?: string;
  name?: string;
  config?: any;
  showCopyButton?: boolean;
}) {
  return (
    <figure data-rehype-pretty-code-figure="">
      {title ? (
        <figcaption
          className="flex items-center gap-2 text-site-code-foreground [&_svg]:size-4 [&_svg]:text-site-code-foreground [&_svg]:opacity-70"
          data-language={language}
          data-rehype-pretty-code-title=""
        >
          {getIconForLanguageExtension(language)}
          {title}
        </figcaption>
      ) : null}
      {showCopyButton ? (
        <CopyButton
          event={eventName as any}
          properties={{
            base: config?.base,
            iconLibrary: config?.iconLibrary,
            name,
            style: config?.style,
          }}
          value={code}
        />
      ) : null}
      <HighlightedCode code={code} language={language} />
    </figure>
  );
}
