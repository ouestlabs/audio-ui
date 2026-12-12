import { type ComponentProps, lazy, Suspense } from "react";
import type { IconLibraryName } from "shadcn/icons";
import { useConfig } from "@/hooks/use-config";
import { useMounted } from "@/hooks/use-mounted";
import { useDesignSystemSearchParams } from "@/lib/design-system/search-params";

const IconLucide = lazy(() =>
  import("@/registry/icons/icon-lucide").then((mod) => ({
    default: mod.IconLucide,
  }))
);

const IconTabler = lazy(() =>
  import("@/registry/icons/icon-tabler").then((mod) => ({
    default: mod.IconTabler,
  }))
);

const IconHugeicons = lazy(() =>
  import("@/registry/icons/icon-hugeicons").then((mod) => ({
    default: mod.IconHugeicons,
  }))
);

const IconPhosphor = lazy(() =>
  import("@/registry/icons/icon-phosphor").then((mod) => ({
    default: mod.IconPhosphor,
  }))
);

const IconRemixicon = lazy(() =>
  import("@/registry/icons/icon-remixicon").then((mod) => ({
    default: mod.IconRemixicon,
  }))
);

export function IconPlaceholder({
  ...props
}: {
  [K in IconLibraryName]: string;
} & ComponentProps<"svg">) {
  const mounted = useMounted();
  const [params] = useDesignSystemSearchParams();
  const [config] = useConfig();

  // The URL's choice first, the saved one after.
  const iconLibraryValue = params.iconLibrary ?? config.iconLibrary;
  const iconName = props[iconLibraryValue];

  if (!(iconName && mounted)) {
    return null;
  }

  return (
    <Suspense
      fallback={<svg aria-hidden="true" className={props.className} />}
      key={`${iconLibraryValue}-${iconName}`}
    >
      {iconLibraryValue === "lucide" && (
        <IconLucide name={iconName} {...props} />
      )}
      {iconLibraryValue === "tabler" && (
        <IconTabler name={iconName} {...props} />
      )}
      {iconLibraryValue === "hugeicons" && (
        <IconHugeicons name={iconName} {...props} />
      )}
      {iconLibraryValue === "phosphor" && (
        <IconPhosphor name={iconName} {...props} />
      )}
      {iconLibraryValue === "remixicon" && (
        <IconRemixicon name={iconName} {...props} />
      )}
    </Suspense>
  );
}
