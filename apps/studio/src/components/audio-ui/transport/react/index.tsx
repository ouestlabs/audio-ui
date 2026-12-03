import { createParts } from "@ui-sdk/react/primitive";
import {
  type ComponentProps,
  type ReactElement,
  type ReactNode,
  useCallback,
  useRef,
} from "react";
import { buttonVariants } from "@/components/ui/button";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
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
import { transportIcons } from "../core/icons";

/** Which element each part is. */
const parts = createParts(transport, {
  loop: "button",
  play: "button",
  position: "output",
  "punch-in": "button",
  "punch-out": "button",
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
  transport: "@container/transport flex w-full min-w-0 items-center gap-3",
  "transport-loop": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-2xl/transport:hidden aria-pressed:bg-muted aria-pressed:text-foreground"
  ),
  "transport-more": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@min-2xl/transport:hidden"
  ),
  "transport-play": buttonVariants({ size: "icon-sm", variant: "default" }),
  "transport-punch-in": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-2xl/transport:hidden aria-pressed:bg-destructive/15 aria-pressed:text-destructive"
  ),
  "transport-punch-out": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-2xl/transport:hidden aria-pressed:bg-destructive/15 aria-pressed:text-destructive"
  ),
  "transport-position": "w-16 font-mono text-sm tabular-nums",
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
  slot: string;
}) {
  const toggle = useCallback(() => press(slot), [press, slot]);
  return (
    <MenuCheckboxItem checked={checked} onCheckedChange={toggle} value={slot}>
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
 * what changes and what reports the change.
 */
function More({
  on,
  punchable,
}: {
  on: Record<(typeof SWITCHES)[number]["slot"], boolean>;
  punchable: boolean;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const press = useCallback(
    (slot: string) =>
      trigger.current
        ?.closest('[data-slot="transport"]')
        ?.querySelector<HTMLElement>(`[data-slot="transport-${slot}"]`)
        ?.click(),
    []
  );
  return (
    <Menu>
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
  /** Shows the punch in and punch out buttons, after the loop. */
  punchable?: boolean;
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
  punchable = false,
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
            on={{
              loop,
              "punch-in": punchIn,
              "punch-out": punchOut,
            }}
            punchable={punchable}
          />
          {children}
        </>
      )}
    </parts.Root>
  );
}
