import { ellipsis, plus } from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import {
  type FocusEvent,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Toggle } from "@/components/ui/toggle";
import { CLIP_LOOP_CLASS } from "@/models/arrangement/clip-panel";
import {
  clipStepOf,
  freePadNote,
  newPatternFor,
  type TrackPads,
  trackPadsOf,
  trackPatternsOf,
} from "@/models/arrangement/clip-steps";
import type { DeviceChains } from "@/models/chain";
import { DRUM_DECAYS, type DrumVoice } from "@/models/chain/rack";
import type { ClipView } from "@/models/clip-view";
import type { Item, Sequence } from "@/models/sequence";
import {
  type MidiSource,
  PATTERN_LENGTHS,
  PATTERN_ROW_LENGTHS,
  patternGridOf,
  patternStepsOf,
  type Sources,
  sourceIdOf,
} from "@/models/sources";
import type { Tracks } from "@/models/tracks";
import type { Transport } from "@/models/transport";
import { Knob } from "@/registry/bases/audio-ui/elements/knob";
import { Sequencer } from "@/registry/bases/audio-ui/elements/sequencer";
import {
  decibels,
  formatPan,
} from "@/registry/bases/audio-ui/panels/rack-panel";

/** Makes the commits of several models one step: a history's `batch`. */
type Batch = <T>(run: () => T) => T;

/** The voices a new channel can start with, each the drum synthesis's. */
const VOICES: readonly { label: string; voice: DrumVoice }[] = [
  { label: "Kick", voice: "kick" },
  { label: "Snare", voice: "snare" },
  { label: "Hat", voice: "hat" },
];

const BY_MENU = { reason: "menu", source: "pointer" } as const;
const BY_STRIP = { reason: "strip", source: "pointer" } as const;

/** The pattern a clip plays, and the pads of its track: what the clip view's steps are of. */
function usePattern({
  clip,
  sources,
  tracks,
}: {
  clip: Item | undefined;
  sources: Sources;
  tracks: Tracks;
}) {
  const all = useSyncExternalStore(sources.subscribe, sources.get, sources.get);
  const list = useSyncExternalStore(tracks.subscribe, tracks.get, tracks.get);
  return useMemo(() => {
    // The track as it is now: a pad's change renews it.
    const of = clip ? tracks.laneOf(clip.lane)?.track.id : undefined;
    const track = list.find((each) => each.id === of);
    const id = clip ? sourceIdOf(clip) : undefined;
    const found = all.find((each) => each.id === id);
    return {
      pads: trackPadsOf(track),
      pattern: found?.kind === "midi" ? found : undefined,
      track: track?.id,
    };
  }, [all, clip, list, tracks]);
}

/**
 * The pattern a sequencer clip plays, as a menu in the clip view's bar: the
 * patterns of its track to switch to, a new empty one, one of its own when
 * other clips play the same, and how many steps it lasts. Each is one step of
 * the history.
 */
export function PatternMenu({
  batch,
  clip,
  sequence,
  sources,
  tracks,
}: {
  batch: Batch;
  clip: Item | undefined;
  sequence: Sequence;
  sources: Sources;
  tracks: Tracks;
}) {
  const { pattern, track } = usePattern({ clip, sources, tracks });
  const items = useSyncExternalStore(
    sequence.subscribe,
    sequence.get,
    sequence.get
  );
  const patterns = useMemo(
    () => (track ? trackPatternsOf(track, items, tracks, sources) : []),
    [items, sources, track, tracks]
  );
  const shared =
    pattern !== undefined &&
    items.some(
      (item) => item.id !== clip?.id && sourceIdOf(item) === pattern.id
    );
  const steps = pattern ? patternStepsOf(pattern) : 16;
  const choose = useCallback(
    (id: string) => {
      if (clip && id !== pattern?.id) {
        sequence.edit(
          [{ fields: { source: id }, id: clip.id, type: "set" }],
          BY_MENU
        );
      }
    },
    [clip, pattern?.id, sequence]
  );
  const make = useCallback(() => {
    if (clip && track) {
      newPatternFor(clip, track, steps, { batch, sequence, sources }, BY_MENU);
    }
  }, [batch, clip, sequence, sources, steps, track]);
  const own = useCallback(() => {
    if (clip) {
      sources.own(clip.id, BY_MENU);
    }
  }, [clip, sources]);
  const lengthTo = useCallback(
    (value: string) => {
      if (pattern) {
        sources.setPattern(pattern.id, [], { steps: Number(value) }, BY_MENU);
      }
    },
    [pattern, sources]
  );
  const name = pattern?.name ?? pattern?.id ?? "Pattern";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Pattern: ${name}`}
        className={CLIP_LOOP_CLASS}
        data-agent-hidden=""
        data-clip-view-action="pattern"
        disabled={!clip}
      >
        <span className="max-w-32 truncate">{name}</span>
        <span className="text-muted-foreground">{steps}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        aria-label="Pattern"
        className="w-auto min-w-48"
        data-agent-hidden=""
      >
        <DropdownMenuRadioGroup onValueChange={choose} value={pattern?.id}>
          {patterns.map((each: MidiSource) => (
            <DropdownMenuRadioItem closeOnSelect key={each.id} value={each.id}>
              {each.name ?? each.id}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem disabled={!track} onSelect={make}>
            New pattern
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!shared} onSelect={own}>
            Own pattern
          </DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger disabled={!pattern}>
              Length
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-40">
              <DropdownMenuRadioGroup
                onValueChange={lengthTo}
                value={String(steps)}
              >
                {PATTERN_LENGTHS.map((each) => (
                  <DropdownMenuRadioItem
                    closeOnSelect
                    key={each}
                    value={String(each)}
                  >
                    {each} steps
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** A voice of the Add channel menu. */
function VoiceItem({
  label,
  onAdd,
  voice,
}: {
  label: string;
  onAdd: (voice: DrumVoice) => void;
  voice: DrumVoice;
}) {
  const add = useCallback(() => onAdd(voice), [onAdd, voice]);
  return <DropdownMenuItem onSelect={add}>{label}</DropdownMenuItem>;
}

/** A channel's name being typed: Enter or leaving it renames it, Escape puts it back. */
function NameField({
  name,
  onDone,
  onRename,
}: {
  name: string;
  onDone: () => void;
  onRename: (name: string) => void;
}) {
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);
  const keep = useCallback(
    (event: FocusEvent<HTMLInputElement>) => {
      const next = event.currentTarget.value.trim();
      if (next && next !== name) {
        onRename(next);
      }
      onDone();
    },
    [name, onDone, onRename]
  );
  const key = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Escape") {
        event.currentTarget.value = name;
      }
      if (event.key === "Enter" || event.key === "Escape") {
        event.preventDefault();
        event.currentTarget.blur();
      }
    },
    [name]
  );
  return (
    <Input
      aria-label={`Name of ${name}`}
      className="h-7 w-24 min-w-0 px-1.5 text-xs"
      defaultValue={name}
      onBlur={keep}
      onKeyDown={key}
      ref={field}
    />
  );
}

type Pad = TrackPads["pads"][number];

/** What a channel's strip does, through the device chains and the pattern. */
interface ChannelActions {
  copy: (pad: Pad) => void;
  length: (pad: Pad, steps: number | null) => void;
  mix: (pad: Pad, mix: Partial<NonNullable<Pad["mix"]>>) => void;
  move: (pad: Pad, by: -1 | 1) => void;
  remove: (pad: Pad) => void;
  rename: (pad: Pad, name: string) => void;
  turn: (pad: Pad, mix: { gain?: number; pan?: number }) => void;
  turned: () => void;
}

/** A channel's menu: renamed, copied, moved, its own length, taken away. */
function ChannelMenu({
  actions,
  first,
  last,
  onRename,
  own,
  pad,
  steps,
}: {
  actions: ChannelActions;
  first: boolean;
  last: boolean;
  onRename: () => void;
  own: number | undefined;
  pad: Pad;
  steps: number;
}) {
  const copy = useCallback(() => actions.copy(pad), [actions, pad]);
  const up = useCallback(() => actions.move(pad, -1), [actions, pad]);
  const down = useCallback(() => actions.move(pad, 1), [actions, pad]);
  const remove = useCallback(() => actions.remove(pad), [actions, pad]);
  const lengthTo = useCallback(
    (value: string) =>
      actions.length(pad, value === "pattern" ? null : Number(value)),
    [actions, pad]
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${pad.name} menu`}
        render={<Button className="size-7" size="icon-sm" variant="ghost" />}
      >
        <GlyphIcon aria-hidden="true" className="size-4" glyph={ellipsis} />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-48">
        <DropdownMenuGroup>
          <DropdownMenuItem onSelect={onRename}>Rename</DropdownMenuItem>
          <DropdownMenuItem onSelect={copy}>Copy</DropdownMenuItem>
          <DropdownMenuItem disabled={first} onSelect={up}>
            Move up
          </DropdownMenuItem>
          <DropdownMenuItem disabled={last} onSelect={down}>
            Move down
          </DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>Length</DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="max-h-(--available-height) w-48 overflow-y-auto">
              <DropdownMenuRadioGroup
                onValueChange={lengthTo}
                value={own === undefined ? "pattern" : String(own)}
              >
                <DropdownMenuRadioItem closeOnSelect value="pattern">
                  The pattern's, {steps}
                </DropdownMenuRadioItem>
                {PATTERN_ROW_LENGTHS.filter((each) => each < steps).map(
                  (each) => (
                    <DropdownMenuRadioItem
                      closeOnSelect
                      key={each}
                      value={String(each)}
                    >
                      {each} steps
                    </DropdownMenuRadioItem>
                  )
                )}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onSelect={remove} variant="destructive">
            Remove
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** A channel beside its row of steps: mute, solo, volume and pan, its name, which picks it and is typed again on a double-click or F2, and its menu. */
function ChannelStrip({
  actions,
  first,
  last,
  onPick,
  own,
  pad,
  picked,
  steps,
}: {
  actions: ChannelActions;
  first: boolean;
  last: boolean;
  onPick: (pad: string) => void;
  own: number | undefined;
  pad: Pad;
  picked: boolean;
  steps: number;
}) {
  const [naming, setNaming] = useState(false);
  const mix = { gain: 1, muted: false, pan: 0, soloed: false, ...pad.mix };
  const name = useCallback(() => setNaming(true), []);
  const named = useCallback(() => setNaming(false), []);
  const rename = useCallback(
    (next: string) => actions.rename(pad, next),
    [actions, pad]
  );
  const pick = useCallback(() => onPick(pad.id), [onPick, pad.id]);
  const keys = useCallback((event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "F2") {
      event.preventDefault();
      setNaming(true);
    }
  }, []);
  const mute = useCallback(
    (muted: boolean) => actions.mix(pad, { muted }),
    [actions, pad]
  );
  const solo = useCallback(
    (soloed: boolean) => actions.mix(pad, { soloed }),
    [actions, pad]
  );
  const gain = useCallback(
    (value: number) => actions.turn(pad, { gain: value }),
    [actions, pad]
  );
  const pan = useCallback(
    (value: number) => actions.turn(pad, { pan: value }),
    [actions, pad]
  );
  return (
    <div
      aria-label={`${pad.name} channel`}
      className="sticky start-0 z-10 flex shrink-0 items-center gap-1 self-stretch bg-background ps-1 pe-1"
      data-slot="sequencer-channel"
      role="group"
    >
      <Toggle
        aria-label={`Mute ${pad.name}`}
        className="h-7 min-w-7 px-0 text-xs"
        onPressedChange={mute}
        pressed={mix.muted}
        size="sm"
        variant="outline"
      >
        M
      </Toggle>
      <Toggle
        aria-label={`Solo ${pad.name}`}
        className="h-7 min-w-7 px-0 text-xs"
        onPressedChange={solo}
        pressed={mix.soloed}
        size="sm"
        variant="outline"
      >
        S
      </Toggle>
      <Knob
        aria-label={`${pad.name} volume`}
        formatValue={decibels}
        max={2}
        min={0}
        onValueChange={gain}
        onValueCommit={actions.turned}
        size="xs"
        step={0.01}
        value={mix.gain}
        valueLabel="hidden"
      />
      <Knob
        anchor={0}
        aria-label={`${pad.name} pan`}
        formatValue={formatPan}
        max={1}
        min={-1}
        onValueChange={pan}
        onValueCommit={actions.turned}
        size="xs"
        step={0.01}
        value={mix.pan}
        valueLabel="hidden"
      />
      {naming ? (
        <NameField name={pad.name} onDone={named} onRename={rename} />
      ) : (
        <button
          aria-pressed={picked}
          className="h-7 w-24 min-w-0 truncate rounded-md px-1.5 text-start text-muted-foreground text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-muted aria-pressed:text-foreground"
          onClick={pick}
          onDoubleClick={name}
          onKeyDown={keys}
          type="button"
        >
          {pad.name}
        </button>
      )}
      <ChannelMenu
        actions={actions}
        first={first}
        last={last}
        onRename={name}
        own={own}
        pad={pad}
        steps={steps}
      />
    </div>
  );
}

/**
 * A sequencer clip's pattern in the clip view: a row of steps per pad of its
 * track's drum rack, each step fainter the softer it plays, the velocities of
 * the channel picked under its row, the step the transport plays marked.
 * A stroke across the steps or the velocities is one step of the history,
 * and every clip that plays the pattern plays it. Beside each row its
 * channel: mute, solo, volume, pan and name, set through the device chains,
 * and a menu to copy it with its steps, move it, give it a length of its own
 * or take it away. An Add channel menu puts a new pad on the next free note.
 */
export function ClipSteps({
  batch,
  chains,
  clip,
  clipView,
  sources,
  tracks,
  transport,
}: {
  batch: Batch;
  /** The device chains of the tracks, which hold the pads: none shows nothing to edit. */
  chains: DeviceChains | undefined;
  clip: Item | undefined;
  clipView: ClipView;
  sources: Sources;
  tracks: Tracks;
  transport: Transport;
}) {
  const { pads, pattern, track } = usePattern({ clip, sources, tracks });
  const list = useMemo(() => pads?.pads ?? [], [pads]);
  const pitches = useMemo(() => list.map((pad) => pad.pad.note), [list]);
  const grid = useMemo(
    () =>
      pattern
        ? patternGridOf(pattern, pitches)
        : { pattern: [], steps: 16, velocities: [] },
    [pattern, pitches]
  );
  const [picked, setPicked] = useState<string>();
  const row = Math.max(
    0,
    list.findIndex((pad) => pad.id === picked)
  );
  const step = useMemo(
    () => clipStepOf(clipView, transport, sources),
    [clipView, sources, transport]
  );
  // A knob's turn is one step: the chains' gesture opens at its first change and closes at its commit.
  const turning = useRef<{ open: boolean }>({ open: false });
  const actions = useMemo<ChannelActions | undefined>(() => {
    if (!(chains && pads && track)) {
      return;
    }
    const { rack } = pads;
    return {
      copy: (pad) =>
        batch(() => {
          const done = chains.duplicateChain(track, rack, pad.id, BY_MENU);
          const after = trackPadsOf(tracks.trackOf(track))?.pads ?? [];
          const made = after[after.findIndex((each) => each.id === pad.id) + 1];
          if (done.ok && made && pattern) {
            const from = patternGridOf(pattern, [pad.pad.note]);
            sources.setPattern(
              pattern.id,
              [made.pad.note],
              {
                pattern: from.pattern,
                rows: {
                  [String(made.pad.note)]:
                    pattern.rows?.[String(pad.pad.note)] ?? null,
                },
                velocities: from.velocities,
              },
              BY_MENU
            );
          }
          return done;
        }),
      length: (pad, steps) => {
        if (pattern) {
          sources.setPattern(
            pattern.id,
            [pad.pad.note],
            { rows: { [String(pad.pad.note)]: steps } },
            BY_MENU
          );
        }
      },
      mix: (pad, mix) =>
        chains.setChain(track, rack, pad.id, { mix }, BY_STRIP),
      move: (pad, by) => {
        const all = trackPadsOf(tracks.trackOf(track))?.pads ?? [];
        const to = all.findIndex((each) => each.id === pad.id) + by;
        const chainsNow =
          tracks
            .trackOf(track)
            ?.devices?.find((each) => each.id === rack)
            ?.rack?.chains.map((each) => each.id) ?? [];
        const target = all[to];
        if (target) {
          chains.moveChain(
            track,
            rack,
            pad.id,
            chainsNow.indexOf(target.id),
            BY_MENU
          );
        }
      },
      remove: (pad) => chains.removeChain(track, rack, pad.id, BY_MENU),
      rename: (pad, name) =>
        chains.setChain(track, rack, pad.id, { name }, BY_STRIP),
      turn: (pad, mix) => {
        const gesture = turning.current;
        if (!gesture.open) {
          gesture.open = chains.begin({ reason: "drag", source: "pointer" });
        }
        chains.setChain(track, rack, pad.id, { mix }, BY_STRIP);
      },
      turned: () => {
        const gesture = turning.current;
        if (gesture.open) {
          gesture.open = false;
          chains.end();
        }
      },
    };
  }, [batch, chains, pads, pattern, sources, track, tracks]);
  const commit = useCallback(
    (value: boolean[][], details: { reason?: string }) => {
      if (pattern) {
        sources.setPattern(
          pattern.id,
          pitches,
          { pattern: value },
          { reason: details.reason, source: "pointer" }
        );
      }
    },
    [pattern, pitches, sources]
  );
  const commitVelocities = useCallback(
    (velocities: number[][], details: { reason?: string }) => {
      if (pattern) {
        sources.setPattern(
          pattern.id,
          pitches,
          { velocities },
          { reason: details.reason, source: "pointer" }
        );
      }
    },
    [pattern, pitches, sources]
  );
  const add = useCallback(
    (value: DrumVoice) => {
      const voice = VOICES.find((each) => each.voice === value);
      if (chains && pads && track && voice) {
        chains.pad(
          track,
          pads.rack,
          freePadNote(pads.pads),
          {
            decay: DRUM_DECAYS[voice.voice],
            kind: "synth",
            tune: 0,
            voice: voice.voice,
          },
          voice.label,
          BY_MENU
        );
      }
    },
    [chains, pads, track]
  );
  const strip = useCallback(
    (index: number) => {
      const pad = list[index];
      return pad && actions ? (
        <ChannelStrip
          actions={actions}
          first={index === 0}
          last={index === list.length - 1}
          onPick={setPicked}
          own={pattern?.rows?.[String(pad.pad.note)]}
          pad={pad}
          picked={index === row}
          steps={grid.steps}
        />
      ) : null;
    },
    [actions, grid.steps, list, pattern?.rows, row]
  );
  if (!(chains && pads && pattern)) {
    return (
      <p className="p-4 text-muted-foreground text-sm">
        {pattern
          ? "Put a drum rack on the track: its pads are the pattern's rows."
          : "The clip plays no pattern."}
      </p>
    );
  }
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 overflow-auto ps-2 pe-3 pt-2 pb-2">
        <Sequencer
          aria-label={`${pattern.name ?? "Pattern"} steps`}
          beatEvery={4}
          className="w-max min-w-full [&_[data-slot=sequencer-cells]]:auto-cols-[minmax(0.75rem,1fr)] [&_[data-slot=sequencer-cells]:first-child]:flex-1 [&_[data-slot=sequencer-velocity]]:h-6"
          data-agent-hidden=""
          dir="ltr"
          onValueCommit={commit}
          onVelocityCommitted={commitVelocities}
          renderRowLabel={strip}
          rowLabels={list.map((pad) => pad.name)}
          shadeByVelocity
          size="sm"
          source={step}
          value={grid.pattern}
          velocities={grid.velocities}
          velocityRow={row}
        />
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                className="ms-1 mt-1 text-muted-foreground"
                size="sm"
                variant="ghost"
              />
            }
          >
            <GlyphIcon aria-hidden="true" className="size-4" glyph={plus} />
            Add channel
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-40">
            <DropdownMenuGroup>
              {VOICES.map((each) => (
                <VoiceItem
                  key={each.voice}
                  label={each.label}
                  onAdd={add}
                  voice={each.voice}
                />
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
