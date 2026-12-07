import { matchesShortcut } from "@ui-sdk/core";
import {
  type ComponentProps,
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { TransportLoop } from "@/components/audio-ui/transport/core";
import { Transport } from "@/components/audio-ui/transport/react";
import {
  VIEW_KINDS,
  type WaveformFrameLook,
  type WaveformFrequencyScale,
  type WaveformSpectrogramLook,
  type WaveformViewKind,
  type WaveformWaveLook,
} from "@/components/audio-ui/waveform/core";
import { FREQUENCY_SCALES } from "@/components/audio-ui/waveform/core/frequencies";
import {
  Waveform,
  WaveformRegion,
  WaveformRegionHandle,
} from "@/components/audio-ui/waveform/react";
import { Button } from "@/components/ui/button";
import { getAgent } from "@/lab/agent/bridge";
import { cuesBy } from "@/lab/experiments/audio-editor/audio-editor.edits";
import { GUIDED } from "@/lab/experiments/audio-editor/audio-editor.guides";
import {
  frameSettings,
  spectrogramSettings,
  waveSettings,
} from "@/lab/experiments/audio-editor/audio-editor.look";
import {
  beatsOf,
  createLoopStore,
  type LoopStore,
  secondsOf,
  TEMPO,
} from "@/lab/experiments/audio-editor/audio-editor.loop";
import {
  mountAudioEditorElement,
  mountAudioEditorVue,
} from "@/lab/experiments/audio-editor/audio-editor.mount";
import {
  type Look,
  mountPictureElement,
  mountPictureVue,
} from "@/lab/experiments/audio-editor/audio-editor.picture";
import {
  createScriptModel,
  type ScriptStep,
  stepsOf,
} from "@/lab/experiments/audio-editor/audio-editor.script";
import { SCRUB_CHOICES } from "@/lab/experiments/audio-editor/audio-editor.scrub";
import {
  type Audio,
  createSound,
  notesIn,
  type Sound,
} from "@/lab/experiments/audio-editor/audio-editor.sound";
import { choose, chosen } from "@/lab/lib/search";
import type { BenchProps } from "@/lab/types";
import { positionOf } from "@/models/player";

/** Whether an edit is heard while it is made. */
const AUDITIONS = ["on", "off"] as const;

/** The bar in the framework the bench is set to, over a player: back, play, record (a take at the playhead, from the microphone), the loop and the position. */
function Bar({
  framework,
  loop,
  sound,
}: {
  framework: "react" | "vue" | "web";
  loop: LoopStore;
  sound: Sound;
}) {
  const held = useSyncExternalStore(loop.subscribe, loop.get, loop.get);
  const change = useCallback(
    (next: TransportLoop | null) => {
      if (next) {
        loop.set(next);
      }
    },
    [loop]
  );
  const { recorder } = sound;
  const recording = useSyncExternalStore(recorder.subscribe, recorder.get);
  const [refused, setRefused] = useState(false);
  const record = useCallback(() => {
    setRefused(false);
    sound.record().catch(() => setRefused(true));
  }, [sound]);
  const into = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (framework === "react" || !into.current) {
      return;
    }
    const recordOf = {
      recording: () => recorder.get() !== null,
      subscribe: recorder.subscribe,
      toggle: record,
    };
    const mounted =
      framework === "vue"
        ? mountAudioEditorVue(into.current, sound.player, loop, recordOf)
        : mountAudioEditorElement(into.current, sound.player, loop, recordOf);
    return mounted.remove;
  }, [framework, loop, record, recorder, sound]);
  // The transport takes what the bar leaves it, which it folds into its ⋯ when there is too little: a width of its own would fold its loop.
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      {framework === "react" ? (
        <div className="min-w-0 flex-1">
          <Transport
            aria-label="Transport"
            loop={held}
            onLoopChange={change}
            onRecordingChange={record}
            player={sound.player}
            recordable
            recording={recording !== null}
            tempo={TEMPO}
          />
        </div>
      ) : (
        <div className="min-w-0 flex-1" ref={into} />
      )}
      {refused ? (
        <span className="text-muted-foreground text-xs" role="status">
          No microphone
        </span>
      ) : null}
    </div>
  );
}

/** Undo and redo of the edits made on the picture. */
function EditButtons({ sound }: { sound: Sound }) {
  const { edits } = sound;
  const canUndo = useSyncExternalStore(edits.subscribe, edits.canUndo);
  const canRedo = useSyncExternalStore(edits.subscribe, edits.canRedo);
  return (
    <div className="flex items-center gap-2">
      <Button
        disabled={!canUndo}
        onClick={edits.undo}
        size="sm"
        variant="outline"
      >
        Undo
      </Button>
      <Button
        disabled={!canRedo}
        onClick={edits.redo}
        size="sm"
        variant="outline"
      >
        Redo
      </Button>
    </div>
  );
}

/**
 * The script of the edits, a step each: pointed at, by the pointer or the
 * keys, its marks are over the sound; pressed, they stay until it is pressed
 * again. An agent points at one through the `Script` model.
 */
function ScriptSteps({ sound }: { sound: Sound }) {
  const edits = useSyncExternalStore(sound.edits.subscribe, sound.edits.get);
  const script = useMemo(() => createScriptModel(sound), [sound]);
  const pointed = useSyncExternalStore(
    script.model.subscribe,
    script.pointed,
    script.pointed
  );
  useEffect(() => getAgent().register(script.model), [script]);
  const steps = useMemo(
    () => (edits.length ? stepsOf(sound) : []),
    [edits, sound]
  );
  if (!steps.length) {
    return null;
  }
  return (
    <ol
      aria-label="Script"
      className="flex shrink-0 gap-1 overflow-x-auto border-t px-3 py-2"
    >
      {steps.map((step, index) => (
        <li key={step.id}>
          <StepButton
            index={index}
            point={script.point}
            pointed={pointed}
            sound={sound}
            step={step}
          />
        </li>
      ))}
    </ol>
  );
}

/** A step of the script: its marks over the sound while it is pointed at, kept once it is pressed. */
function StepButton({
  index,
  point,
  pointed,
  sound,
  step,
}: {
  index: number;
  point: (index: number | null, source?: string) => number | null;
  pointed: number | null;
  sound: Sound;
  step: ScriptStep;
}) {
  const show = useCallback(() => sound.point(index), [index, sound]);
  const back = useCallback(() => sound.point(pointed), [pointed, sound]);
  const press = useCallback(
    () => point(pointed === index ? null : index, "mouse"),
    [index, point, pointed]
  );
  return (
    <Button
      aria-pressed={pointed === index}
      className="font-mono text-xs"
      onBlur={back}
      onClick={press}
      onFocus={show}
      onPointerEnter={show}
      onPointerLeave={back}
      size="sm"
      title={step.words}
      variant={pointed === index ? "secondary" : "ghost"}
    >
      {step.call}
    </Button>
  );
}

/** The sound with no gain line to edit: the one it has is in its samples. */
const withoutLine = (audio: Audio): Audio => ({
  ...audio,
  gainLine: undefined,
  tracks: audio.tracks?.map((track) => ({ ...track, gainLine: undefined })),
});

/** The sound with the cues put and taken off by hand. */
const withCues = (audio: Audio, hand: Parameters<typeof cuesBy>[1]): Audio => ({
  ...audio,
  cues: cuesBy(audio.cues, hand, null),
  tracks: audio.tracks?.map((track) => ({
    ...track,
    cues: cuesBy(track.cues ?? [], hand, track.name),
  })),
});

/** The shape of the sound, as its samples draw it, with the playhead the player moves and a press that seeks: in the framework the bench is set to. */
function Picture({
  audio: engineAudio,
  framework,
  loop,
  look,
  markers,
  onLook,
  sound,
}: {
  audio: Audio;
  framework: "react" | "vue" | "web";
  look: Look;
  loop: LoopStore;
  /** Whether there are markers to put. */
  markers: boolean;
  /** The waveform shows something else: an agent asked it. */
  onLook: (next: Partial<Look>) => void;
  sound: Sound;
}) {
  const {
    ask,
    audition,
    copied,
    edits,
    guides,
    mark,
    player,
    scrub,
    settings,
    recorder,
    editTrack,
  } = sound;
  const tracksSet = useSyncExternalStore(settings.subscribe, settings.get);
  const recording = useSyncExternalStore(recorder.subscribe, recorder.get);
  const places = useSyncExternalStore(edits.subscribe, edits.markers);
  const hand = useSyncExternalStore(edits.subscribe, edits.cues);
  const audio = useMemo(() => withCues(engineAudio, hand), [engineAudio, hand]);
  const found = notesIn(audio, look.view);
  const marks = useSyncExternalStore(guides.subscribe, guides.get);
  const edit = useCallback<
    NonNullable<ComponentProps<typeof Waveform>["onEdit"]>
  >((next, details) => ask(next, details.source), [ask]);
  const held = useSyncExternalStore(loop.subscribe, loop.get, loop.get);
  const move = useCallback(
    (value: readonly [number, number]) => {
      loop.set({
        ...loop.get(),
        end: beatsOf(value[1]),
        start: beatsOf(value[0]),
      });
    },
    [loop]
  );
  const into = useRef<HTMLDivElement>(null);
  const first = useRef(audio);
  const lookNow = useRef(look);
  lookNow.current = look;
  const turnNow = useRef(onLook);
  turnNow.current = onLook;
  const turnView = useCallback(
    (view: WaveformViewKind) => onLook({ view }),
    [onLook]
  );
  const turnScale = useCallback(
    (frequencyScale: WaveformFrequencyScale) => onLook({ frequencyScale }),
    [onLook]
  );
  const turnLook = useCallback(
    (spectrogramLook: WaveformSpectrogramLook) => onLook({ spectrogramLook }),
    [onLook]
  );
  const turnWave = useCallback(
    (waveLook: WaveformWaveLook) => onLook({ waveLook }),
    [onLook]
  );
  const turnFrame = useCallback(
    (frameLook: WaveformFrameLook) => onLook({ frameLook }),
    [onLook]
  );
  const mounted = useRef<{
    look: (next: Look) => void;
    show: (next: Audio) => void;
  } | null>(null);
  useEffect(() => {
    if (framework === "react" || !into.current) {
      return;
    }
    const mount = framework === "vue" ? mountPictureVue : mountPictureElement;
    const made = mount(
      into.current,
      first.current,
      player,
      loop,
      ask,
      turnNow.current,
      {
        audition,
        copied,
        editTrack,
        edits,
        guides,
        mark,
        recorder,
        scrub,
        settings,
      },
      markers
    );
    made.look(lookNow.current);
    mounted.current = made;
    return made.remove;
  }, [
    ask,
    audition,
    copied,
    edits,
    framework,
    guides,
    loop,
    mark,
    markers,
    player,
    scrub,
    settings,
    recorder,
    editTrack,
  ]);
  useEffect(() => {
    mounted.current?.look(look);
  }, [look]);
  useEffect(() => {
    // Edited, it stays the one it was: its window and what is selected with it.
    first.current = audio;
    mounted.current?.show(audio);
  }, [audio]);
  const source = useMemo(() => positionOf(player), [player]);
  const seek = useCallback(
    (value: number) => {
      player.time = value;
    },
    [player]
  );
  if (framework !== "react") {
    return <div className="h-full" ref={into} />;
  }
  return (
    <div className="h-full *:data-[slot=waveform]:h-full *:data-[slot=waveform]:grid-rows-[minmax(0,1fr)_auto_auto] *:data-[slot=waveform]:has-data-[slot=waveform-markers]:grid-rows-[auto_minmax(0,1fr)_auto_auto]">
      <Waveform
        aria-label="Song"
        channels={audio.channels}
        className="h-auto min-h-0 rounded-none"
        cues={audio.cues}
        duration={audio.duration}
        editable
        frameLook={look.frameLook}
        frequencyScale={look.frequencyScale}
        gainLine={audio.gainLine}
        grid
        guides={marks}
        levelRuler
        markers={markers ? places : undefined}
        notes={found.notes}
        onAudition={audition}
        onClipChange={copied}
        onEdit={edit}
        onFrameLookChange={turnFrame}
        onFrequencyScaleChange={turnScale}
        onGuidesChange={guides.set}
        onMarkersChange={mark}
        onScrub={scrub}
        onSpectrogramLookChange={turnLook}
        onTrackChange={editTrack}
        onTrackSettingsChange={settings.set}
        onValueChange={seek}
        onViewChange={turnView}
        onWaveLookChange={turnWave}
        pauses={audio.pauses}
        recording={recording}
        ruler
        selectable
        source={source}
        spectrogramLook={look.spectrogramLook}
        trackSettings={tracksSet}
        tracks={found.tracks}
        variant="playhead"
        view={look.view}
        waveLook={look.waveLook}
        zoomable
      >
        {held.on ? (
          <WaveformRegion
            onValueChange={move}
            region="loop"
            value={[secondsOf(held.start), secondsOf(held.end)]}
          >
            <WaveformRegionHandle aria-label="Loop start" edge="start" />
            <WaveformRegionHandle aria-label="Loop end" edge="end" />
          </WaveformRegion>
        ) : null}
      </Waveform>
    </div>
  );
}

/**
 * A transport bar over a real sound: audio.js's engine plays one of its
 * samples and draws its waveform, and the bar plays, pauses, loops and seeks
 * it, in bars and in time. The bar knows no framework and no engine: it reads
 * a player.
 */
export function AudioEditorBench({ onSettingsChange, settings }: BenchProps) {
  const loop = useMemo(() => createLoopStore(), []);
  const picture = useRef<HTMLDivElement>(null);
  const [sound, setSound] = useState<Sound | null>(null);
  const [audio, setAudio] = useState<Audio | null>(null);
  const several = Boolean(settings.tracks);
  const lined = Boolean(settings.gainLine);
  const view = chosen(settings, "view", VIEW_KINDS);
  const frequencyScale = chosen(settings, "frequencyScale", FREQUENCY_SCALES);
  const spectrogramLook = useMemo(
    () => spectrogramSettings.read(settings),
    [settings]
  );
  const waveLook = useMemo(() => waveSettings.read(settings), [settings]);
  const frameLook = useMemo(() => frameSettings.read(settings), [settings]);
  const scrubbed = chosen(settings, "scrub", SCRUB_CHOICES);
  useEffect(() => {
    sound?.scrubBy(scrubbed === "off" ? null : scrubbed);
  }, [scrubbed, sound]);
  const auditioned = chosen(settings, "audition", AUDITIONS) === "on";
  useEffect(() => {
    sound?.auditionBy(auditioned);
  }, [auditioned, sound]);
  const guided = chosen(settings, "guides", GUIDED);
  useEffect(() => {
    sound?.guides.by(guided);
  }, [guided, sound]);
  const look = useMemo(
    () => ({ frameLook, frequencyScale, spectrogramLook, view, waveLook }),
    [frameLook, frequencyScale, spectrogramLook, view, waveLook]
  );
  const turn = useCallback(
    (next: Partial<Look>) => {
      onSettingsChange?.({
        ...(next.view ? choose("view", VIEW_KINDS, next.view) : {}),
        ...(next.frequencyScale
          ? choose("frequencyScale", FREQUENCY_SCALES, next.frequencyScale)
          : {}),
        ...(next.spectrogramLook
          ? spectrogramSettings.write(next.spectrogramLook)
          : {}),
        ...(next.waveLook ? waveSettings.write(next.waveLook) : {}),
        ...(next.frameLook ? frameSettings.write(next.frameLook) : {}),
      });
    },
    [onSettingsChange]
  );
  const shown = useMemo(
    () => (audio && !lined ? withoutLine(audio) : audio),
    [audio, lined]
  );
  useEffect(() => {
    const into = picture.current;
    if (!into) {
      return;
    }
    let gone = false;
    let made: Sound | undefined;
    const load = async () => {
      const next = await createSound(into, several);
      if (gone) {
        next.remove();
        return;
      }
      made = next;
      setSound(next);
      const samples = await next.ready;
      if (!gone) {
        setAudio(samples);
      }
    };
    load().catch(() => undefined);
    return () => {
      gone = true;
      made?.remove();
      setSound(null);
      setAudio(null);
    };
  }, [several]);
  useEffect(() => {
    if (!sound) {
      return;
    }
    let gone = false;
    const make = async () => {
      const samples = await sound.edit(sound.edits.get());
      if (samples && !gone) {
        setAudio(samples);
      }
    };
    let last = sound.edits.get();
    const stop = sound.edits.subscribe(() => {
      // Markers change no sound.
      if (sound.edits.get() !== last) {
        last = sound.edits.get();
        make().catch(() => undefined);
      }
    });
    return () => {
      gone = true;
      stop();
    };
  }, [sound]);
  const undoKey = useCallback(
    (event: KeyboardEvent) => {
      if (matchesShortcut(event.nativeEvent, "mod+Z")) {
        event.preventDefault();
        sound?.edits.undo();
      } else if (matchesShortcut(event.nativeEvent, "mod+Shift+Z")) {
        event.preventDefault();
        sound?.edits.redo();
      }
    },
    [sound]
  );
  /** A press on the sound goes on to something else: what is marked was seen. */
  const seen = useCallback(
    ({ target }: PointerEvent) => {
      if ((target as Element).closest('[data-slot="waveform-control"]')) {
        sound?.guides.clear();
      }
    },
    [sound]
  );
  let framework: "react" | "vue" | "web" = "react";
  if (settings.vue) {
    framework = "vue";
  } else if (settings.web) {
    framework = "web";
  }
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: hears the undo keys of what is in it
    <div className="flex h-full w-full flex-col" onKeyDown={undoKey}>
      <div className="sticky top-0 z-10 flex shrink-0 items-center justify-between gap-6 border-b bg-background px-3 py-2">
        {sound ? <Bar framework={framework} loop={loop} sound={sound} /> : null}
        {sound ? <EditButtons sound={sound} /> : null}
      </div>
      <div
        className="relative min-h-0 flex-1"
        onPointerDownCapture={seen}
        ref={picture}
      >
        {sound && shown ? (
          <Picture
            audio={shown}
            framework={framework}
            look={look}
            loop={loop}
            markers={Boolean(settings.markers)}
            onLook={turn}
            sound={sound}
          />
        ) : null}
        {sound?.source === "silent" ? (
          <p className="p-6 text-muted-foreground text-sm">
            A silent player stands in: run <code>bun run audiojs:build</code>{" "}
            for audio.js's engine and a sound to play.
          </p>
        ) : null}
      </div>
      {sound ? <ScriptSteps sound={sound} /> : null}
    </div>
  );
}
