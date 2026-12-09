import * as React from "react";
import {
  Picker,
  PickerContent,
  PickerGroup,
  PickerRadioGroup,
  PickerRadioItem,
  PickerTrigger,
  usePickerSide,
} from "@/components/customizer/pickers/picker";
import { BaseLogo } from "@/components/site/built-on";
import { useConfig } from "@/hooks/use-config";
import { useMounted } from "@/hooks/use-mounted";
import { useDesignSystemSearchParams } from "@/lib/design-system/search-params";
import { BASES, type Base } from "@/registry/config";

/** A base's name beside its logo. UI SDK's logo spells its name, so a Beta label takes the name's place there, the name left to screen readers. */
function BaseLabel({ base }: { base: Base }) {
  if (base.name !== "ui-sdk") {
    return base.title;
  }
  return (
    <>
      <span className="sr-only">{base.title}</span>
      <span className="site-rounded-sm border border-site-border px-1.5 py-0.5 font-medium text-[10px] text-site-muted-foreground leading-none">
        Beta
      </span>
    </>
  );
}

export function BasePicker({
  isMobile,
  anchorRef,
}: {
  isMobile: boolean;
  anchorRef: React.RefObject<HTMLDivElement | null>;
}) {
  const mounted = useMounted();
  const [params, setParams] = useDesignSystemSearchParams();
  const [config, setConfig] = useConfig();

  const currentBase = React.useMemo(
    () => BASES.find((base) => base.name === (params.base ?? config.base)),
    [params.base, config.base]
  );

  const handleValueChange = React.useCallback(
    (value: string) => {
      const newBase = BASES.find((base) => base.name === value);
      if (!newBase) {
        return;
      }

      setParams({ base: newBase.name });
      setConfig((prev) => ({ ...prev, base: newBase.name }));
    },
    [setParams, setConfig]
  );

  return (
    <Picker>
      <PickerTrigger>
        <div className="flex flex-col justify-start text-left">
          <div className="text-site-muted-foreground text-xs">
            Component Library
          </div>
          <div className="font-medium text-site-foreground text-sm">
            {mounted && currentBase ? <BaseLabel base={currentBase} /> : "..."}
          </div>
        </div>
        {mounted && currentBase ? (
          <div className="-translate-y-1/2 pointer-events-none absolute top-1/2 right-4 flex h-5 select-none items-center text-site-foreground">
            <BaseLogo className="h-5 w-auto" name={currentBase.name} />
          </div>
        ) : null}
      </PickerTrigger>
      <PickerContent
        align={isMobile ? "center" : "start"}
        anchor={isMobile ? anchorRef : undefined}
        side={usePickerSide(isMobile)}
      >
        <PickerRadioGroup
          onValueChange={handleValueChange}
          value={currentBase?.name}
        >
          <PickerGroup>
            {BASES.map((base) => (
              <PickerRadioItem key={base.name} value={base.name}>
                <BaseLogo
                  className="size-auto h-4 w-auto shrink-0 text-site-foreground"
                  name={base.name}
                />
                <BaseLabel base={base} />
              </PickerRadioItem>
            ))}
          </PickerGroup>
        </PickerRadioGroup>
      </PickerContent>
    </Picker>
  );
}
