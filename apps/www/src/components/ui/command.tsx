import * as CommandPrimitive from "@ui-sdk/react/command";
import { cn } from "cn";
import * as React from "react";
import { IconPlaceholder } from "@/components/icon-placeholder";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { InputGroup, InputGroupAddon } from "@/components/ui/input-group";

function Command({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Command>) {
  return (
    <CommandPrimitive.Command
      className={cn(
        "cn-command flex size-full flex-col overflow-hidden",
        className
      )}
      {...props}
    />
  );
}

function CommandDialog({
  title = "Command Palette",
  description = "Search for a command to run...",
  children,
  className,
  showCloseButton = false,
  ...props
}: Omit<React.ComponentProps<typeof Dialog>, "children"> & {
  title?: string;
  description?: string;
  className?: string;
  showCloseButton?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Dialog {...props}>
      <DialogContent
        className={cn(
          "cn-command-dialog top-1/3 translate-y-0 overflow-hidden p-0",
          className
        )}
        showCloseButton={showCloseButton}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

function CommandInput({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.CommandInput>) {
  return (
    <div className="cn-command-input-wrapper" data-slot="command-input-wrapper">
      <InputGroup className="cn-command-input-group">
        <CommandPrimitive.CommandInput
          aria-label={props.placeholder || "Search"}
          className={cn(
            "cn-command-input outline-hidden disabled:cursor-not-allowed disabled:opacity-50",
            className
          )}
          {...props}
        />
        <InputGroupAddon>
          <IconPlaceholder
            className="cn-command-input-icon"
            hugeicons="SearchIcon"
            lucide="SearchIcon"
            phosphor="MagnifyingGlassIcon"
            remixicon="RiSearchLine"
            tabler="IconSearch"
          />
        </InputGroupAddon>
      </InputGroup>
    </div>
  );
}

function CommandList({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.CommandList>) {
  return (
    <CommandPrimitive.CommandList
      className={cn(
        "cn-command-list overflow-x-hidden overflow-y-auto",
        className
      )}
      {...props}
    />
  );
}

function CommandEmpty({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.CommandEmpty>) {
  return (
    <CommandPrimitive.CommandEmpty
      className={cn("cn-command-empty", className)}
      {...props}
    />
  );
}

function CommandGroup({
  className,
  heading,
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof CommandPrimitive.CommandGroup>,
  "children"
> & {
  children?: React.ReactNode;
} & {
  heading?: React.ReactNode;
}) {
  return (
    <CommandPrimitive.CommandGroup
      className={cn("cn-command-group", className)}
      {...props}
    >
      {heading && (
        <CommandPrimitive.CommandGroupLabel cmdk-group-heading="">
          {heading}
        </CommandPrimitive.CommandGroupLabel>
      )}
      {children}
    </CommandPrimitive.CommandGroup>
  );
}

function CommandSeparator({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.CommandSeparator>) {
  return (
    <CommandPrimitive.CommandSeparator
      className={cn("cn-command-separator", className)}
      {...props}
    />
  );
}

function CommandItem({
  className,
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof CommandPrimitive.CommandItem>,
  "children"
> & {
  children?: React.ReactNode;
}) {
  return (
    <CommandPrimitive.CommandItem
      className={cn(
        "cn-command-item cn-command-item-ui-sdk group/command-item data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className
      )}
      {...props}
    >
      {children}
      <IconPlaceholder
        className="cn-command-item-indicator ml-auto opacity-0 group-has-data-[slot=command-shortcut]/command-item:hidden group-data-[checked=true]/command-item:opacity-100"
        hugeicons="Tick02Icon"
        lucide="CheckIcon"
        phosphor="CheckIcon"
        remixicon="RiCheckLine"
        tabler="IconCheck"
      />
    </CommandPrimitive.CommandItem>
  );
}

function CommandShortcut({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.CommandShortcut>) {
  return (
    <CommandPrimitive.CommandShortcut
      className={cn(
        "cn-command-shortcut cn-command-shortcut-ui-sdk",
        className
      )}
      {...props}
    />
  );
}

export {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
};
