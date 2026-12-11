import { Icons } from "@/components/site/icons";

/**
 * The component library the registry is built on, shown, not chosen: UI SDK,
 * in beta. Its logo spells its name, so a Beta label takes the name's place,
 * the name left to screen readers. The look of a picker's trigger, at rest.
 */
export function ComponentLibrary() {
  return (
    <div className="site-rounded-xl md:site-rounded-lg in-data-[slot=sheet-content]:site-rounded-lg relative w-[160px] shrink-0 select-none border border-site-foreground/10 bg-site-muted/50 p-2 font-site-sans md:w-full in-data-[slot=sheet-content]:w-full md:border-transparent in-data-[slot=sheet-content]:border-transparent md:bg-transparent in-data-[slot=sheet-content]:bg-transparent">
      <div className="flex flex-col justify-start text-left">
        <div className="text-site-muted-foreground text-xs">
          Component Library
        </div>
        <div className="font-medium text-site-foreground text-sm">
          <span className="sr-only">UI SDK</span>
          <span className="site-rounded-sm border border-site-border px-1.5 py-0.5 font-medium text-[10px] text-site-muted-foreground leading-none">
            Beta
          </span>
        </div>
      </div>
      <div className="-translate-y-1/2 pointer-events-none absolute top-1/2 right-4 flex h-5 items-center text-site-foreground">
        <Icons.uiSdk className="h-5 w-auto" />
      </div>
    </div>
  );
}
