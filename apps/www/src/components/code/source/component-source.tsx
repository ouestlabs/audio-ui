import { keepPreviousData, useQuery } from "@tanstack/react-query";
import * as React from "react";
import { HighlightedCode } from "@/components/code/block/highlighted-code";
import { CopyButton } from "@/components/code/copy/copy-button";
import { getIconForLanguageExtension } from "@/components/site/icons";
import { Button } from "@/components/ui/button";
import { useConfig } from "@/hooks/use-config";
import { readItemCode } from "@/lib/code/item-code";
import { cn } from "@/lib/utils";
import type { IconLibraryName } from "@/registry/config";

const DEFAULT_STYLE_NAME = "ui-sdk-nova";

export interface ComponentSourceProps {
  className?: string;
  eventName?: "copy_component_code";
  /** Which file of the registry item to show, when it installs several. @default 0 */
  file?: number;
  /** Loads the code and reports it to `onCode`, but shows nothing: for a panel not opened yet, whose highlighted code would be thousands of elements no one sees. */
  hidden?: boolean;
  iconLibrary?: IconLibraryName;
  language?: string;
  name: string;
  /** Called with the code once it is there, and with none where it did not load: for a bar drawn outside it. */
  onCode?: (code?: string) => void;
  showCopyButton?: boolean;
  styleName?: string;
  title?: string;
}

/** Said in place of code that did not load, with the way to ask for it again. */
function NotLoaded({
  className,
  onRetry,
}: {
  className?: string;
  onRetry: () => void;
}) {
  return (
    <div
      className={cn(
        "flex min-h-10 items-center justify-between gap-2 py-1 pr-1.5 pl-3",
        className
      )}
    >
      <span className="font-site-mono text-site-destructive text-xs">
        The code did not load.
      </span>
      <Button onClick={onRetry} size="sm" type="button" variant="ghost">
        Try again
      </Button>
    </div>
  );
}

export function ComponentSource({
  name,
  file = 0,
  hidden = false,
  title,
  language,
  className,
  styleName = DEFAULT_STYLE_NAME,
  iconLibrary,
  eventName,
  onCode,
  showCopyButton = true,
}: React.ComponentProps<"div"> & ComponentSourceProps) {
  const [config] = useConfig();

  // The code of a style stays on screen until the one of the next is there; where that one does not load, none is shown for it.
  const {
    data: code,
    isError,
    refetch,
  } = useQuery({
    placeholderData: keepPreviousData,
    queryFn: () => readItemCode(name, file, { iconLibrary, styleName }),
    queryKey: ["itemCode", name, file, styleName, iconLibrary],
    staleTime: Number.POSITIVE_INFINITY,
  });
  const retry = React.useCallback(() => {
    refetch();
  }, [refetch]);

  React.useEffect(() => {
    onCode?.(code);
  }, [code, onCode]);

  if (hidden) {
    return null;
  }

  if (isError) {
    return <NotLoaded className={className} onRetry={retry} />;
  }

  if (!code) {
    // The room the code takes, with nothing moving in it.
    return <div aria-hidden="true" className={cn("min-h-24", className)} />;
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
