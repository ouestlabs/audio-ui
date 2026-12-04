import { createParts } from "@ui-sdk/react/primitive";
import {
  type ComponentProps,
  type ReactElement,
  type ReactNode,
  useCallback,
  useRef,
  useState,
} from "react";
import { buttonVariants } from "@/components/ui/button";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuItemIndicator,
  MenuTrigger,
} from "@/components/ui/menu";
import {
  Tooltip,
  TooltipContent,
  TooltipShortcut,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { transport } from "../core";
import { isExtraFolded, openExtra } from "../core/extra";
import { transportIcons } from "../core/icons";

/** Which element each part is. */
const parts = createParts(transport, {
  loop: "button",
  play: "button",
  position: "output",
  "punch-in": "button",
  "punch-out": "button",
  record: "button",
  rewind: "button",
  root: "div",
  seek: "input",
  time: "output",
});

/**
 * How each part of the transport is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the options: `data-playing` and `data-loop`
 * on the root and the buttons, `aria-pressed` on the loop.
 */
export const transportParts = Object.freeze({
  transport:
    "@container/transport flex w-full min-w-0 items-center gap-3 @max-3xs/transport:gap-1",
  "transport-extra":
    "m-0 shrink-0 overflow-visible border-0 p-0 text-inherit @min-sm/transport:static @min-sm/transport:block @min-sm/transport:bg-transparent @max-sm/transport:rounded-lg @max-sm/transport:bg-popover @max-sm/transport:p-2.5 @max-sm/transport:shadow-md @max-sm/transport:ring-1 @max-sm/transport:ring-foreground/10",
  "transport-loop": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-lg/transport:hidden aria-pressed:bg-muted aria-pressed:text-foreground"
  ),
  "transport-more": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@min-lg/transport:hidden"
  ),
  "transport-play": buttonVariants({ size: "icon-sm", variant: "default" }),
  "transport-punch-in": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-lg/transport:hidden aria-pressed:bg-destructive/15 aria-pressed:text-destructive"
  ),
  "transport-punch-out": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-lg/transport:hidden aria-pressed:bg-destructive/15 aria-pressed:text-destructive"
  ),
  "transport-position": "w-16 shrink-0 font-mono text-sm tabular-nums",
  "transport-record": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "text-destructive aria-pressed:bg-destructive! aria-pressed:text-background!"
  ),
  "transport-rewind": buttonVariants({ size: "icon-sm", variant: "ghost" }),
  "transport-seek":
    "h-1 min-w-24 flex-1 cursor-pointer accent-primary @max-2xl/transport:hidden",
  "transport-time":
    "whitespace-nowrap font-mono text-muted-foreground text-xs tabular-nums @max-2xl/transport:hidden",
});

/** A glyph of the transport's buttons. */
function Glyph({ name }: { name: keyof typeof transportIcons }) {
  return (
    <svg
      aria-hidden="true"
      className="size-4"
      fill="currentColor"
      viewBox="0 0 24 24"
    >
      <path d={transportIcons[name]} />
    </svg>
  );
}

/** A button's hint: its name, and its key when it has one. */
function Hint({
  children,
  label,
  shortcut,
}: {
  children: ReactElement;
  label: string;
  shortcut?: string;
}) {
  return (
    <Tooltip shortcut={shortcut}>
      <TooltipTrigger render={children} />
      <TooltipContent>
        {label}
        {shortcut ? <TooltipShortcut /> : null}
      </TooltipContent>
    </Tooltip>
  );
}

const BAR = '[data-slot="transport"]';

/** The switches a narrow bar has no room for, by the part each one presses. */
const SWITCHES = [
  { label: "Loop", slot: "loop" },
  { label: "Punch in", slot: "punch-in" },
  { label: "Punch out", slot: "punch-out" },
] as const;

/** An item of the menu: a switch, which presses its part. */
function SwitchItem({
  checked,
  label,
  press,
  slot,
}: {
  checked: boolean;
  label: string;
  press: (slot: string) => void;
  slot: (typeof SWITCHES)[number]["slot"];
}) {
  const toggle = useCallback(() => press(slot), [press, slot]);
  return (
    <MenuCheckboxItem checked={checked} onCheckedChange={toggle} value={slot}>
      <Glyph name={slot} />
      {label}
      <MenuItemIndicator>
        <Glyph name="check" />
      </MenuItemIndicator>
    </MenuCheckboxItem>
  );
}

/**
 * What a narrow bar folds into a menu: the loop and the punch, each item
 * pressing its own part, which the bar hides but keeps, so the part stays
 * what changes and what reports the change. Narrower still, what the app put
 * in the bar is an item too, which opens it.
 */
function More({
  extra,
  on,
  punchable,
}: {
  /** What names the app's own controls in the menu. */
  extra?: string;
  on: Record<(typeof SWITCHES)[number]["slot"], boolean>;
  punchable: boolean;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const press = useCallback(
    (slot: string) =>
      trigger.current
        ?.closest(BAR)
        ?.querySelector<HTMLElement>(`[data-slot="transport-${slot}"]`)
        ?.click(),
    []
  );
  const [folded, setFolded] = useState(false);
  const look = useCallback((open: boolean) => {
    if (open) {
      setFolded(isExtraFolded(trigger.current?.closest(BAR)));
    }
  }, []);
  const show = useCallback(() => {
    if (trigger.current) {
      openExtra(trigger.current.closest(BAR), trigger.current);
    }
  }, []);
  return (
    <Menu onOpenChange={look}>
      <Hint label="More">
        <MenuTrigger
          aria-label="More"
          className={transportParts["transport-more"]}
          data-slot="transport-more"
          ref={trigger}
          render={<button type="button" />}
        >
          <Glyph name="more" />
        </MenuTrigger>
      </Hint>
      <MenuContent>
        {SWITCHES.filter(({ slot }) => punchable || slot === "loop").map(
          ({ label, slot }) => (
            <SwitchItem
              checked={on[slot]}
              key={slot}
              label={label}
              press={press}
              slot={slot}
            />
          )
        )}
        {extra && folded ? (
          <MenuItem onSelect={show} value="extra">
            <Glyph name="tempo" />
            {extra}
          </MenuItem>
        ) : null}
      </MenuContent>
    </Menu>
  );
}

export type TransportProps = Omit<
  ComponentProps<typeof parts.Root>,
  "children"
> & {
  /** What sits at the end of the bar: a tempo field, say. */
  children?: ReactNode;
  /** Names what is at the end of the bar, "Tempo": a bar too narrow for it folds it into its menu under that name. */
  extra?: string;
  /** Shows the punch in and punch out buttons, after the loop. */
  punchable?: boolean;
  /** Shows the record button, after play: `recording` and `onRecordingChange` hold what it shows. */
  recordable?: boolean;
};

/**
 * A transport bar over a player: back to the start, play and pause, a loop,
 * the position in bars, the time and a seek. Give it `player` (a native
 * `<audio>` or audio.js's `<audio-sound>`, through `playerOf`), `tempo` and
 * `beatsPerBar`; Space plays and pauses, Home goes back to the start.
 */
export function Transport({
  children,
  className,
  extra,
  punchable = false,
  recordable = false,
  ...props
}: TransportProps) {
  return (
    <parts.Root
      className={cn(transportParts.transport, className)}
      data-slot="transport"
      {...props}
    >
      {({ loop, playing, punchIn, punchOut }) => (
        <>
          <Hint label="Back to the start" shortcut="Home">
            <parts.Rewind
              className={transportParts["transport-rewind"]}
              data-slot="transport-rewind"
            >
              <Glyph name="rewind" />
            </parts.Rewind>
          </Hint>
          <Hint label={playing ? "Pause" : "Play"} shortcut="Space">
            <parts.Play
              className={transportParts["transport-play"]}
              data-slot="transport-play"
            >
              <Glyph name={playing ? "pause" : "play"} />
            </parts.Play>
          </Hint>
          {recordable ? (
            <Hint label="Record">
              <parts.Record
                className={transportParts["transport-record"]}
                data-slot="transport-record"
              >
                <Glyph name="record" />
              </parts.Record>
            </Hint>
          ) : null}
          <Hint label="Loop">
            <parts.Loop
              aria-label="Loop"
              className={transportParts["transport-loop"]}
              data-slot="transport-loop"
            >
              <Glyph name="loop" />
            </parts.Loop>
          </Hint>
          {punchable ? (
            <>
              <Hint label="Punch in">
                <parts.PunchIn
                  className={transportParts["transport-punch-in"]}
                  data-slot="transport-punch-in"
                >
                  <Glyph name="punch-in" />
                </parts.PunchIn>
              </Hint>
              <Hint label="Punch out">
                <parts.PunchOut
                  className={transportParts["transport-punch-out"]}
                  data-slot="transport-punch-out"
                >
                  <Glyph name="punch-out" />
                </parts.PunchOut>
              </Hint>
            </>
          ) : null}
          <parts.Position
            className={transportParts["transport-position"]}
            data-slot="transport-position"
          />
          <parts.Seek
            className={transportParts["transport-seek"]}
            data-slot="transport-seek"
          />
          <parts.Time
            className={transportParts["transport-time"]}
            data-slot="transport-time"
          />
          <More
            extra={extra}
            on={{
              loop,
              "punch-in": punchIn,
              "punch-out": punchOut,
            }}
            punchable={punchable}
          />
          {extra ? (
            <div
              className={transportParts["transport-extra"]}
              data-slot="transport-extra"
              popover="auto"
            >
              {children}
            </div>
          ) : (
            children
          )}
        </>
      )}
    </parts.Root>
  );
}
