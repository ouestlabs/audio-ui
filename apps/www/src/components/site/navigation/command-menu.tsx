import {
  BookOpenIcon,
  ComponentIcon,
  CornerDownLeftIcon,
  SearchIcon,
  XIcon,
} from "@audio-ui/icons/react";
import { useRouter } from "@tanstack/react-router";
import { useShortcut } from "@ui-sdk/react/shortcuts";
import * as React from "react";
import { copyToClipboardWithMeta } from "@/components/code/copy/copy-button";
import { ComponentEmptyState } from "@/components/site/layout/empty-state";
import {
  FrameContent,
  FrameFooter,
  FrameHeader,
} from "@/components/site/layout/frame";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Separator } from "@/components/ui/separator";
import { useConfig } from "@/hooks/use-config";
import { useFramework } from "@/hooks/use-framework";
import { useIsMac } from "@/hooks/use-is-mac";
import { packageManagerCommands } from "@/lib/code/highlight-code";
import { shownTo } from "@/lib/docs/content/frameworks";
import { pageInstall } from "@/lib/docs/content/install-docs";
import { cn } from "@/lib/utils";

type CommandPage = {
  url: string;
  name: string;
  isComponent: boolean;
};

function isEditableTarget(target: EventTarget | null) {
  return (
    (target instanceof HTMLElement && target.isContentEditable) ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

/** Whether no text is selected in the field being typed in: a copy takes that text first. */
function noTextSelected() {
  const field = document.activeElement;
  return !(
    field instanceof HTMLInputElement &&
    field.selectionStart !== field.selectionEnd
  );
}

export type CommandMenuGroup = {
  id: string;
  name: string;
  pages: CommandPage[];
};

type NavItem = { href: string; label: string; soon?: boolean };

/** What the menu knows an entry by, which is also what it searches. */
const navValue = (item: NavItem) => `Navigation ${item.label}`;
const pageValue = (group: CommandMenuGroup, page: CommandPage) =>
  page.name ? `${group.name} ${page.name}` : "";

/** The entry the menu opens on: the first one that goes somewhere. */
function firstEntry(navItems: NavItem[], [group]: CommandMenuGroup[]) {
  const item = navItems.find(({ soon }) => !soon);
  if (item) {
    return navValue(item);
  }
  return group?.pages[0] ? pageValue(group, group.pages[0]) : null;
}

/** The page of the docs an entry stands for, or none. */
function pageAt(groups: CommandMenuGroup[], value: string | null) {
  for (const group of groups) {
    const page = group.pages.find((each) => pageValue(group, each) === value);
    if (page) {
      return page;
    }
  }
}

export function CommandMenu({
  groups,
  navItems,
}: {
  groups: CommandMenuGroup[];
  navItems: NavItem[];
}) {
  const router = useRouter();
  const isMac = useIsMac();
  const [open, setOpen] = React.useState(false);
  const trigger = React.useRef<HTMLButtonElement>(null);

  const close = React.useCallback(() => setOpen(false), []);
  const navigate = React.useCallback(
    (href: string) => {
      setOpen(false);
      router.navigate({ href });
    },
    [router]
  );

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || e.key === "/") {
        // The menu is mounted in several places (header, sidebar, bar): the first shown on the page to hear the key opens its own, the others leave it. A hidden one would open a dialog inside its hidden header.
        if (
          e.defaultPrevented ||
          isEditableTarget(e.target) ||
          !trigger.current?.checkVisibility()
        ) {
          return;
        }

        e.preventDefault();
        setOpen((isOpen) => !isOpen);
      }
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger
        render={
          <Button
            aria-label="Search"
            className="justify-between gap-2 bg-site-foreground/8 pr-1.5 hover:bg-site-foreground/12"
            ref={trigger}
            variant="secondary"
          >
            <span className="flex min-w-0 items-center gap-2">
              <SearchIcon aria-hidden className="shrink-0 opacity-60" />
              <span className="truncate font-normal text-site-muted-foreground">
                Search…
              </span>
            </span>
            <KbdGroup className="max-sm:hidden">
              <Kbd className="border">{isMac ? "⌘" : "Ctrl"}</Kbd>
              <Kbd className="border">K</Kbd>
            </KbdGroup>
          </Button>
        }
      />
      <DialogContent
        className="flex max-h-[calc(100dvh-1.5rem)] flex-col max-sm:h-[calc(100dvh-1.5rem)] gap-0 overflow-hidden rounded-(--frame-radius) border border-site-border/80 bg-[color-mix(in_oklab,var(--site-muted)_50%,var(--site-background))] p-0.5 shadow-2xl ring-0 max-sm:top-3 max-sm:max-w-[calc(100%-1.5rem)] max-sm:translate-y-0 sm:max-w-xl **:data-[slot=command-item]:data-highlighted:bg-site-muted **:data-[slot=command-item]:max-sm:py-2.5 **:data-[slot=command]:bg-transparent"
        showCloseButton={false}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Search…</DialogTitle>
          <DialogDescription>Search for a command to run…</DialogDescription>
        </DialogHeader>
        <CommandMenuSearch
          groups={groups}
          navItems={navItems}
          onClose={close}
          onNavigate={navigate}
        />
      </DialogContent>
    </Dialog>
  );
}

/**
 * What the menu shows, made once it opens and gone once it closes: a closed
 * menu, on every page, renders none of its hundreds of entries as the reader
 * goes from page to page, and hears no key. The entry highlighted is all it
 * holds: what its foot says Enter and the copy keys do is read from it, so
 * where nothing is found there is nothing to go to nor to copy.
 */
function CommandMenuSearch({
  groups,
  navItems,
  onClose,
  onNavigate,
}: {
  groups: CommandMenuGroup[];
  navItems: NavItem[];
  onClose: () => void;
  onNavigate: (href: string) => void;
}) {
  const isMac = useIsMac();
  const [{ packageManager }] = useConfig();
  const [framework] = useFramework();
  const search = React.useRef<HTMLDivElement>(null);
  // The pages of the reader's framework alone.
  const shownGroups = React.useMemo(
    () =>
      groups
        .map((group) => ({
          ...group,
          pages: group.pages.filter(({ url }) => shownTo(url, framework)),
        }))
        .filter((group) => group.pages.length > 0),
    [framework, groups]
  );
  const [highlighted, setHighlighted] = React.useState(() =>
    firstEntry(navItems, shownGroups)
  );
  const page = pageAt(shownGroups, highlighted);
  const install = page?.isComponent
    ? packageManagerCommands(pageInstall(page.url, framework))
    : null;
  const command = install?.[packageManager] ?? "";

  useShortcut(
    command ? "mod+c" : null,
    () => {
      onClose();
      copyToClipboardWithMeta(command, {
        name: "copy_command",
        properties: { command, pm: packageManager },
      });
    },
    {
      description: "Copy the command",
      layer: search,
      when: noTextSelected,
    }
  );

  return (
    <>
      <Command
        className="min-h-0 flex-1 gap-0 rounded-none! p-0"
        filter="contains"
        onValueChange={setHighlighted}
        ref={search}
        value={highlighted}
      >
        <FrameHeader className="shrink-0 flex-row items-center gap-1 p-1 **:data-[slot=command-input-wrapper]:flex-1 **:data-[slot=command-input-wrapper]:p-0">
          <CommandInput placeholder="Search…" />
          <DialogClose
            render={
              <Button
                aria-label="Close search"
                className="sm:hidden"
                size="icon-sm"
                variant="ghost"
              >
                <XIcon aria-hidden />
              </Button>
            }
          />
        </FrameHeader>
        <FrameContent className="flex min-h-0 flex-1 flex-col rounded-(--frame-radius-inner) p-1">
          <CommandList className="no-scrollbar scroll-fade min-h-0 flex-1 scroll-pt-2 scroll-pb-1.5 max-sm:max-h-none sm:min-h-80 sm:flex-none">
            <CommandEmpty className="p-0 data-empty:flex data-empty:h-full data-empty:min-h-80">
              <ComponentEmptyState
                className="m-1"
                description="Try another word, such as a component, a device or a page."
                title="No results found"
              />
            </CommandEmpty>
            <CommandMenuPages
              groups={shownGroups}
              navItems={navItems}
              onNavigate={onNavigate}
            />
          </CommandList>
        </FrameContent>
      </Command>
      <FrameFooter className="h-10 shrink-0 flex-row items-center gap-2 px-3 py-0 font-medium text-site-muted-foreground text-xs">
        {highlighted === null ? null : (
          <div className="flex shrink-0 items-center gap-2">
            <CommandMenuKbd>
              <CornerDownLeftIcon />
            </CommandMenuKbd>{" "}
            Go to Page
          </div>
        )}
        {command ? (
          <>
            <Separator orientation="vertical" />
            <div className="flex min-w-0 flex-1 items-center gap-1">
              <CommandMenuKbd className="shrink-0">
                {isMac ? "⌘" : "Ctrl"}
              </CommandMenuKbd>
              <CommandMenuKbd className="shrink-0">C</CommandMenuKbd>
              <span className="truncate">{command}</span>
            </div>
          </>
        ) : null}
      </FrameFooter>
    </>
  );
}

const GROUP_CLASS =
  "p-0! **:data-[slot=command-group-label]:scroll-mt-16 **:data-[slot=command-group-label]:p-3! **:data-[slot=command-group-label]:pb-1!";

/** The menu's entries: the site's pages, then the docs' by group. */
function CommandMenuPages({
  groups,
  navItems,
  onNavigate,
}: {
  groups: CommandMenuGroup[];
  navItems: NavItem[];
  onNavigate: (href: string) => void;
}) {
  return (
    <>
      {navItems.length > 0 && (
        <CommandGroup className={GROUP_CLASS} heading="Pages">
          {navItems.map((item) => (
            <CommandMenuItem
              disabled={item.soon}
              href={item.soon ? undefined : item.href}
              key={item.href}
              keywords={["nav", "navigation", item.label.toLowerCase()]}
              onNavigate={onNavigate}
              value={navValue(item)}
            >
              <BookOpenIcon />
              <span
                className={cn(
                  "min-w-0 flex-1 truncate",
                  item.soon && "opacity-50"
                )}
              >
                {item.label}
              </span>
              {item.soon ? (
                <span className="site-rounded-sm ml-auto bg-site-muted px-1.5 py-0.5 font-medium text-[10px] text-site-muted-foreground leading-none">
                  Soon
                </span>
              ) : null}
            </CommandMenuItem>
          ))}
        </CommandGroup>
      )}
      {groups.map((group) => (
        <CommandGroup
          className={GROUP_CLASS}
          heading={group.name}
          key={group.id}
        >
          {group.pages.map((item) => (
            <CommandMenuItem
              href={item.url}
              key={item.url}
              keywords={item.isComponent ? ["component"] : undefined}
              onNavigate={onNavigate}
              value={pageValue(group, item)}
            >
              {item.isComponent ? <ComponentIcon /> : <BookOpenIcon />}
              <span className="min-w-0 flex-1 truncate">{item.name}</span>
            </CommandMenuItem>
          ))}
        </CommandGroup>
      ))}
    </>
  );
}

/** An entry of the menu: selecting it goes to `href`. */
function CommandMenuItem({
  children,
  className,
  href,
  onNavigate,
  ...props
}: React.ComponentProps<typeof CommandItem> & {
  href?: string;
  onNavigate: (href: string) => void;
}) {
  const handleSelect = React.useCallback(() => {
    if (href) {
      onNavigate(href);
    }
  }, [href, onNavigate]);

  return (
    <CommandItem
      className={cn(
        "site-rounded-md h-9 border border-transparent px-3! font-medium data-highlighted:border-site-input data-highlighted:bg-site-input/50",
        className
      )}
      onSelect={handleSelect}
      {...props}
    >
      {children}
    </CommandItem>
  );
}

function CommandMenuKbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      className={cn(
        "site-rounded-sm pointer-events-none flex h-5 select-none items-center justify-center gap-1 border border-site-border bg-site-background px-1 font-medium font-site-sans text-[0.7rem] text-site-muted-foreground [&_svg:not([class*='size-'])]:size-3",
        className
      )}
      {...props}
    />
  );
}
