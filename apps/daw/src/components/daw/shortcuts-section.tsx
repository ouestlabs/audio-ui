import { rotateCcw } from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import {
  type MouseEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import {
  type CommandId,
  changed,
  DEFAULTS,
  keysFor,
  keysOf,
  keysPressed,
  SHORTCUT_GROUPS,
  takenBy,
} from "@/lib/daw/shortcuts";
import type { Shortcuts } from "./use-shortcuts";

/** A shortcut's keys, each alternative as this platform writes it. */
function Keys({ keys }: { keys: string }) {
  return (
    <KbdGroup>
      {keysOf(keys).map((each) => (
        <Kbd key={each}>{each}</Kbd>
      ))}
    </KbdGroup>
  );
}

/**
 * Hears the keys pressed while `on`, before anything else in the page: each is
 * given to `press` and does nothing of its own. Escape gives up.
 */
function useKeysPressed(
  on: boolean,
  press: (keys: string | null) => void,
  giveUp: () => void
) {
  useEffect(() => {
    if (!on) {
      return;
    }
    const heard = (event: KeyboardEvent) => {
      // Tab alone goes on to the next control, which gives up by leaving this one.
      if (event.key === "Tab" && !event.shiftKey) {
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.key === "Escape") {
        giveUp();
        return;
      }
      const keys = keysPressed(event);
      if (keys !== undefined && !event.repeat) {
        press(keys);
      }
    };
    window.addEventListener("keydown", heard, true);
    return () => window.removeEventListener("keydown", heard, true);
  }, [giveUp, on, press]);
}

/** Focuses the button pressed: Safari leaves it without, and leaving it is what gives up. */
function holdFocus(event: MouseEvent<HTMLButtonElement>) {
  event.preventDefault();
  event.currentTarget.focus();
}

/** A command with its keys, a button: pressed, the next keys are the command's. Changed, another gives it its own again. */
function CommandRow({
  id,
  name,
  shortcuts: { change, changes, keymap },
}: {
  id: CommandId;
  name: string;
  shortcuts: Shortcuts;
}) {
  const [recording, setRecording] = useState(false);
  const [refused, setRefused] = useState("");
  const button = useRef<HTMLButtonElement>(null);
  const said = useId();
  const keys = keysFor(keymap, id);
  const stop = useCallback(() => {
    setRecording(false);
    setRefused("");
  }, []);
  const toggle = useCallback(() => {
    setRecording((was) => !was);
    setRefused("");
  }, []);
  /** Whether another command has the keys: it is said, and they are not taken. */
  const refuse = useCallback(
    (wanted: string) => {
      const taken = takenBy(keymap, id, wanted);
      setRefused(
        taken ? `${keysOf(wanted).join(" ")} is taken by "${taken.name}".` : ""
      );
      return taken !== undefined;
    },
    [id, keymap]
  );
  const press = useCallback(
    (pressed: string | null) => {
      if (pressed === null) {
        setRefused("These keys can't be a shortcut.");
      } else if (!refuse(pressed)) {
        change(changed(changes, id, pressed));
        setRecording(false);
      }
    },
    [change, changes, id, refuse]
  );
  useKeysPressed(recording, press, stop);
  const reset = useCallback(() => {
    if (!refuse(keysFor(DEFAULTS, id))) {
      change(changed(changes, id, keysFor(DEFAULTS, id)));
      // The button goes with the change it took back.
      button.current?.focus();
    }
  }, [change, changes, id, refuse]);
  const spoken = keysOf(keys).join(" or ") || "no keys";
  return (
    <div className="py-0.5">
      <div className="flex min-h-8 items-center justify-between gap-4 text-sm">
        <span>{name}</span>
        <span className="flex items-center gap-1">
          {id in changes ? (
            <Button
              aria-label={`Reset the keys of ${name}`}
              onClick={reset}
              size="icon-sm"
              variant="ghost"
            >
              <GlyphIcon
                aria-hidden="true"
                className="size-4"
                glyph={rotateCcw}
              />
            </Button>
          ) : null}
          <Button
            aria-describedby={refused ? said : undefined}
            aria-label={
              recording
                ? `${name}: press the new keys`
                : `${name}: ${spoken}. Change`
            }
            aria-pressed={recording}
            onBlur={stop}
            onClick={toggle}
            onMouseDown={holdFocus}
            ref={button}
            size="sm"
            variant={recording ? "secondary" : "outline"}
          >
            {recording ? "Press the new keys" : null}
            {recording || keys ? null : "None"}
            {recording || !keys ? null : <Keys keys={keys} />}
          </Button>
        </span>
      </div>
      <p
        className="text-end text-destructive text-xs empty:hidden"
        id={said}
        role="status"
      >
        {refused}
      </p>
    </div>
  );
}

/**
 * Every key the workstation answers, by what it does, as this platform writes
 * them (KEY-035). A command is given others by pressing them; keys another
 * command answers in the same place are refused.
 */
export function ShortcutsSection({ shortcuts }: { shortcuts: Shortcuts }) {
  const { change, changes } = shortcuts;
  const resetAll = useCallback(() => change({}), [change]);
  return (
    <>
      <div className="flex min-h-8 items-center justify-between gap-4 pb-2">
        <p className="text-muted-foreground text-xs">
          Press a shortcut to change it, then its new keys. Escape leaves it as
          it was.
        </p>
        <Button
          disabled={Object.keys(changes).length === 0}
          focusableWhenDisabled
          onClick={resetAll}
          size="sm"
          variant="outline"
        >
          Reset all
        </Button>
      </div>
      {SHORTCUT_GROUPS.map((group) => (
        <section aria-label={group.name} className="pb-3" key={group.name}>
          <h3 className="pt-1 pb-1 font-medium text-muted-foreground text-xs">
            {group.name}
          </h3>
          {group.shortcuts.map((shortcut) =>
            shortcut.id ? (
              <CommandRow
                id={shortcut.id}
                key={shortcut.id}
                name={shortcut.name}
                shortcuts={shortcuts}
              />
            ) : (
              <div
                className="flex min-h-9 items-center justify-between gap-4 text-sm"
                key={shortcut.name}
              >
                <span>{shortcut.name}</span>
                <span className="px-3">
                  <Keys keys={shortcut.keys ?? ""} />
                </span>
              </div>
            )
          )}
        </section>
      ))}
    </>
  );
}
