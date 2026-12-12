import {
  Fragment,
  type ReactNode,
  type RefObject,
  useCallback,
  useState,
} from "react";
import {
  pickerPopupClassName,
  pickerTriggerClassName,
  usePickerSide,
} from "@/components/customizer/pickers/picker";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface SearchOption {
  icon?: ReactNode;
  label: string;
  note?: string;
  value: string;
}

/** Options under their heading, which a search finds them by too. */
export interface SearchGroup {
  heading?: string;
  options: readonly SearchOption[];
}

/** A picker whose list is long: its row opens a search over the options, the one chosen checked and in view. */
export function SearchPicker({
  anchorRef,
  children,
  groups,
  isMobile,
  label,
  onValueChange,
  value,
}: {
  anchorRef: RefObject<HTMLDivElement | null>;
  /** What the row shows: the choice's name and value. */
  children: ReactNode;
  groups: readonly SearchGroup[];
  isMobile: boolean;
  label: string;
  onValueChange: (value: string) => void;
  value: string;
}) {
  const [open, setOpen] = useState(false);
  const side = usePickerSide(isMobile);
  // Left open beside the page, to try one option after another.
  const choose = useCallback(
    (next: string) => {
      onValueChange(next);
      if (isMobile) {
        setOpen(false);
      }
    },
    [isMobile, onValueChange]
  );

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger className={pickerTriggerClassName}>
        {children}
      </PopoverTrigger>
      <PopoverContent
        align={isMobile ? "center" : "start"}
        anchor={isMobile ? (anchorRef.current ?? undefined) : undefined}
        aria-label={label}
        className={cn(pickerPopupClassName, "gap-0 p-0")}
        side={side}
      >
        <Command
          className="bg-transparent"
          defaultValue={value}
          filter="contains"
          onAction={choose}
        >
          <CommandInput placeholder={`Search ${label.toLowerCase()}`} />
          <CommandList className="scroll-fade-y max-h-80">
            {groups.map((group, index) => (
              <Fragment key={group.heading ?? ""}>
                {index ? <CommandSeparator /> : null}
                <CommandGroup heading={group.heading}>
                  {group.options.map((option) => (
                    <CommandItem
                      className="data-highlighted:bg-site-accent data-highlighted:text-site-accent-foreground data-highlighted:*:[svg]:text-site-accent-foreground"
                      data-checked={option.value === value}
                      key={option.value}
                      keywords={group.heading ? [group.heading] : undefined}
                      label={option.label}
                      value={option.value}
                    >
                      {option.icon}
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate">{option.label}</span>
                        {option.note ? (
                          <span className="text-xs opacity-70">
                            {option.note}
                          </span>
                        ) : null}
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </Fragment>
            ))}
          </CommandList>
          {/* Kept on the page with nothing in it, to be announced: it takes no room until then. */}
          <CommandEmpty className="empty:p-0">Nothing found</CommandEmpty>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
