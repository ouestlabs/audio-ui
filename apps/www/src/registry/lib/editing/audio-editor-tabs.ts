import type { Model, ModelCallResult, ModelChange } from "@/models/model";
import {
  forgetKept,
  keptTabsKey,
  type OpenedFile,
  type Sound,
} from "@/registry/lib/editing/audio-editor-sound";

/** A tab of an audio editor: its id, which stays, and its sound's name. */
export interface SoundTab {
  readonly id: string;
  readonly name: string;
}

/** What a tab opens with: a script and its name, or a file of the person's own; left out, an empty sound. */
export type TabOpening =
  | { readonly file: OpenedFile; readonly name: string }
  | { readonly name: string; readonly script: string };

/** The tabs as they are kept between visits: their ids and names, the one shown, the next id, and the closed ones, whose sounds the next visit lets go. */
interface KeptTabs {
  closed: string[];
  next: number;
  shown: string;
  tabs: SoundTab[];
}

/** How a tab sounds: playing, or muted, its sound going on unheard; a tab not in it is silent. */
export type TabSounding = "muted" | "playing";

/** A tab closed, which can be opened again where it was: its sound, kept as it was. */
interface Closed {
  at: number;
  sound: Sound | undefined;
  tab: SoundTab;
}

/** What a new tab opens with where it is given nothing: an empty sound. */
const EMPTY: TabOpening = { name: "Untitled", script: "audio(0)" };

/** How many closed tabs can be opened again; the one closed before them is let go. */
const REOPENED = 10;

/** The tabs a visit kept under `keepAs`, where there are any that read. */
function keptTabs(keepAs: string | undefined): KeptTabs | null {
  if (keepAs === undefined) {
    return null;
  }
  try {
    const kept = JSON.parse(
      localStorage.getItem(keptTabsKey(keepAs)) ?? "null"
    ) as Partial<KeptTabs> | null;
    const tabs = (kept?.tabs ?? []).filter(
      (tab): tab is SoundTab =>
        typeof tab?.id === "string" && typeof tab.name === "string"
    );
    return tabs.length && typeof kept?.next === "number"
      ? {
          closed: (kept.closed ?? []).filter(
            (id): id is string => typeof id === "string"
          ),
          next: kept.next,
          shown: tabs.some(({ id }) => id === kept.shown)
            ? (kept.shown as string)
            : (tabs[0]?.id ?? ""),
          tabs,
        }
      : null;
  } catch {
    return null;
  }
}

/** The tabs of an audio editor, as `createSoundTabs` gives them. */
export interface SoundTabs extends Model {
  /** Closes a tab, the one shown where none is given: the next one is shown, and an empty one opens where it was the last. It can be opened again where it was (`reopen`). Whether it was there. */
  close: (id?: string) => boolean;
  /** How many closed tabs can be opened again. */
  closed: () => number;
  /** Lets go of every tab's sound. */
  dispose: () => void;
  /** Moves a tab to the place `to` among them. */
  move: (id: string, to: number) => boolean;
  /** Mutes a tab's sound, or lets it be heard again, its volume kept; whether it is there. */
  mute: (id: string, on: boolean) => boolean;
  /** Opens a sound in a new tab after the one shown, and shows it: a script, a file, or an empty sound (`audio(0)`). Its id. */
  open: (opening?: TabOpening) => string;
  /** Opens the tab closed last again, where it was, and shows it. */
  reopen: () => boolean;
  /** Shows a tab. Whether it is there. */
  show: (id: string) => boolean;
  /** The tab shown's id. */
  shown: () => string;
  /** A tab's sound, made the first time it is asked for: its script, its history, its files, kept between visits under a name of its own. */
  sound: (id: string) => Sound | null;
  /** The tabs that sound, by their id: those playing, whether shown or not, as audio.js's editor plays a tab on behind another, and those muted. The same object till one changes. */
  sounding: () => Readonly<Record<string, TabSounding>>;
  /** The tabs, in order. */
  tabs: () => readonly SoundTab[];
}

/**
 * The tabs of an audio editor, as a code editor holds files: a sound each,
 * with its own script, history, selection and files, made the first time it
 * is shown, and one shown. A tab plays on when another is shown, as audio.js's
 * editor plays one behind another, and can be muted. A tab closed stops, and
 * can be opened again where it was,
 * its sound as it was; closing the last opens an empty one. Kept between
 * visits under `keepAs`: the list, and each sound under a name of its own,
 * the first under `keepAs` itself. `create` makes a tab's sound, kept under
 * the name it is given, opening what it is given or an empty sound. An agent
 * opens, shows, closes, reopens and moves tabs.
 */
export function createSoundTabs({
  create,
  keepAs,
}: {
  create: (options: { keepAs?: string; opening?: TabOpening }) => Sound;
  keepAs?: string;
}): SoundTabs {
  const kept = keptTabs(keepAs);
  let next = kept?.next ?? 2;
  let tabs: SoundTab[] = kept?.tabs ?? [{ id: "1", name: "" }];
  let shown = kept?.shown ?? "1";
  const sounds = new Map<string, Sound>();
  const stops = new Map<string, () => void>();
  /** What a new tab opens with, until its sound is made. */
  const openings = new Map<string, TabOpening>();
  const closed: Closed[] = [];
  const listeners = new Set<(change: ModelChange) => void>();
  let sounding: Readonly<Record<string, TabSounding>> = {};
  /** The name a tab's sound is kept under: the first tab's the editor's own. */
  const keptAs = (id: string) => {
    if (keepAs === undefined) {
      return;
    }
    return id === "1" ? keepAs : `${keepAs}-${id}`;
  };
  const state = () => ({ shown, tabs });
  const write = () => {
    if (keepAs === undefined) {
      return;
    }
    try {
      localStorage.setItem(
        keptTabsKey(keepAs),
        JSON.stringify({
          closed: closed.map(({ tab }) => tab.id),
          next,
          shown,
          tabs,
        } satisfies KeptTabs)
      );
    } catch {
      // A page that keeps nothing keeps its tabs for the visit alone.
    }
  };
  const tell = (previous: unknown, reason: string) => {
    write();
    for (const listener of listeners) {
      listener({
        previous,
        reason,
        source: "programmatic",
        type: "commit",
        value: state(),
      });
    }
  };
  /** The tabs that sound now, told where they changed. */
  const heard = () => {
    const now: Record<string, TabSounding> = {};
    for (const [id, made] of sounds) {
      const { muted, playing } = made.player;
      if (muted) {
        now[id] = "muted";
      } else if (playing) {
        now[id] = "playing";
      }
    }
    const was = sounding;
    if (JSON.stringify(now) !== JSON.stringify(was)) {
      sounding = now;
      tell(state(), "sound");
    }
  };
  const rename = (id: string, name: string) => {
    const was = state();
    tabs = tabs.map((tab) => (tab.id === id ? { ...tab, name } : tab));
    tell(was, "rename");
  };
  /** Lets go of a closed tab for good: its sound, and what it kept between visits. */
  const letGo = ({ sound: made, tab }: Closed) => {
    stops.get(tab.id)?.();
    stops.delete(tab.id);
    made?.dispose();
    const name = keptAs(tab.id);
    if (name !== undefined) {
      forgetKept(name).catch(() => undefined);
    }
  };
  const sound = (id: string) => {
    const made = sounds.get(id);
    if (made || !tabs.some((tab) => tab.id === id)) {
      return made ?? null;
    }
    const opening = openings.get(id);
    openings.delete(id);
    const fresh = create({ keepAs: keptAs(id), opening });
    sounds.set(id, fresh);
    // The tab is named by its sound, as it opens another.
    const named = () => {
      const { name } = fresh.opened.get();
      if (tabs.find((tab) => tab.id === id)?.name !== name) {
        rename(id, name);
      }
    };
    named();
    const stopNaming = fresh.opened.subscribe(named);
    const stopHearing = fresh.player.subscribe(heard);
    stops.set(id, () => {
      stopNaming();
      stopHearing();
    });
    return fresh;
  };
  const show = (id: string) => {
    if (!tabs.some((tab) => tab.id === id)) {
      return false;
    }
    if (id !== shown) {
      // The tab shown before plays on, as audio.js's editor plays a tab behind another.
      const was = state();
      shown = id;
      tell(was, "show");
    }
    return true;
  };
  const open = (opening: TabOpening = EMPTY) => {
    const id = String(next);
    next += 1;
    openings.set(id, opening);
    const was = state();
    const at = tabs.findIndex((tab) => tab.id === shown) + 1;
    tabs = [
      ...tabs.slice(0, at),
      { id, name: opening.name },
      ...tabs.slice(at),
    ];
    tell(was, "open");
    show(id);
    return id;
  };
  const close = (id = shown) => {
    const at = tabs.findIndex((each) => each.id === id);
    const tab = tabs[at];
    if (!tab) {
      return false;
    }
    if (tabs.length === 1) {
      open();
    }
    if (id === shown) {
      show((tabs[at + 1] ?? tabs[at - 1] ?? tabs[0])?.id ?? shown);
    }
    const was = state();
    const made = sounds.get(id);
    // A tab closed stops; its sound is kept to open again.
    made?.player.pause();
    sounds.delete(id);
    heard();
    tabs = tabs.filter((each) => each.id !== id);
    closed.push({ at, sound: made, tab });
    for (const dropped of closed.splice(0, closed.length - REOPENED)) {
      letGo(dropped);
    }
    tell(was, "close");
    return true;
  };
  const reopen = () => {
    const last = closed.pop();
    if (!last) {
      return false;
    }
    const was = state();
    if (last.sound) {
      sounds.set(last.tab.id, last.sound);
      heard();
    }
    const at = Math.min(last.at, tabs.length);
    tabs = [...tabs.slice(0, at), last.tab, ...tabs.slice(at)];
    tell(was, "reopen");
    show(last.tab.id);
    return true;
  };
  const mute = (id: string, on: boolean) => {
    const player = sounds.get(id)?.player;
    if (!player) {
      return false;
    }
    player.muted = on;
    heard();
    return true;
  };
  const move = (id: string, to: number) => {
    const tab = tabs.find((each) => each.id === id);
    if (!tab) {
      return false;
    }
    const was = state();
    const others = tabs.filter((each) => each !== tab);
    const place = Math.max(0, Math.min(Math.round(to), others.length));
    tabs = [...others.slice(0, place), tab, ...others.slice(place)];
    tell(was, "move");
    return true;
  };
  /** A tab an agent names: by its id, else by its sound's name. */
  const tabOf = (named: unknown) =>
    tabs.find((tab) => tab.id === String(named)) ??
    tabs.find((tab) => tab.name === named);
  const done = (ok: boolean, why: string): ModelCallResult =>
    ok ? { ok: true, ...state() } : { error: why, ok: false };
  const actions: Record<string, (args: unknown[]) => ModelCallResult> = {
    close: ([named]) => {
      const tab = named === undefined ? undefined : tabOf(named);
      return done(
        close(tab?.id ?? (named === undefined ? shown : "")),
        `No tab is called ${String(named)}.`
      );
    },
    mute: ([named, on]) =>
      done(
        mute(tabOf(named)?.id ?? "", on !== false),
        `No tab is called ${String(named)}.`
      ),
    move: ([named, to]) =>
      done(
        typeof to === "number" && move(tabOf(named)?.id ?? "", to),
        "move(tab, to) takes a tab and a place among them."
      ),
    open: ([script, name]) =>
      typeof script === "string"
        ? done(
            Boolean(
              open({
                name: typeof name === "string" ? name : "Untitled",
                script,
              })
            ),
            ""
          )
        : done(Boolean(open()), ""),
    reopen: () => done(reopen(), "No tab was closed."),
    show: ([named]) =>
      done(show(tabOf(named)?.id ?? ""), `No tab is called ${String(named)}.`),
  };
  // The tabs a visit left closed are let go: their sounds can be opened again no more.
  for (const id of kept?.closed ?? []) {
    const name = keptAs(id);
    if (name !== undefined) {
      forgetKept(name).catch(() => undefined);
    }
  }
  write();
  return {
    agent: {
      actions: Object.keys(actions),
      call: (action, args) =>
        actions[action]?.(args) ?? {
          error: `The tabs have no ${action}.`,
          ok: false,
        },
      component: "tabs",
      read: () => ({
        closed: closed.length,
        shown,
        tabs: tabs.map((tab) => ({
          ...tab,
          shown: tab.id === shown,
          ...(sounding[tab.id] ? { sounding: sounding[tab.id] } : {}),
        })),
      }),
    },
    close,
    closed: () => closed.length,
    dispose: () => {
      for (const stop of stops.values()) {
        stop();
      }
      for (const made of sounds.values()) {
        made.dispose();
      }
      for (const { sound: made } of closed) {
        made?.dispose();
      }
      sounds.clear();
    },
    id: "tabs",
    label: "Tabs",
    move,
    mute,
    open,
    reopen,
    show,
    shown: () => shown,
    sounding: () => sounding,
    sound,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    tabs: () => tabs,
  };
}
