import {
  type ComponentProps,
  type PointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { HistoryButtons } from "@/components/audio-ui/history-buttons";
import { Transport } from "@/components/audio-ui/transport";
import {
  Waveform,
  WaveformRegion,
  WaveformRegionHandle,
} from "@/components/audio-ui/waveform";
import {
  VIEW_KINDS,
  type WaveformFrameLook,
  type WaveformFrequencyScale,
  type WaveformSpectrogramLook,
  type WaveformViewKind,
  type WaveformWaveLook,
} from "@/components/audio-ui/waveform/core";
import { FREQUENCY_SCALES } from "@/components/audio-ui/waveform/frequencies";
import { Button } from "@/components/ui/button";
import { getAgent } from "@/lab/agent/bridge";
import {
  frameSettings,
  spectrogramSettings,
  waveSettings,
} from "@/lab/experiments/audio-editor/audio-editor.look";
import {
  scriptOf,
  sourcesOf,
  valuesOf,
} from "@/lab/experiments/audio-editor/audio-editor.model";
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
  createStepsModel,
  type ScriptStep,
  stepsOf,
} from "@/lab/experiments/audio-editor/audio-editor.script";
import { choose, chosen } from "@/lab/lib/search";
import type { BenchProps } from "@/lab/types";
import {
  type Audio,
  beatsOf,
  createLoopStore,
  EDIT_HEARD,
  GUIDED,
  type LoopStore,
  SOUND_HELD,
  scrubMethodOf,
  secondsOf,
  TEMPO,
  type TransportLoop,
  withCues,
  withoutLine,
} from "@/lib/audio-editor";
import { createSound, notesIn, type Sound } from "@/lib/audio-editor-sound";
import { positionOf } from "@/lib/models/player";
import { cn } from "@/lib/utils";
import { webAudio } from "@/lib/web-audio";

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

/**
 * The script's steps, one an edit: pointed at, by the pointer or the keys, its
 * marks are over the sound; pressed, they stay until it is pressed again. An
 * agent points at one through the `Steps` model, and writes them through the
 * script's own.
 */
function ScriptSteps({ sound }: { sound: Sound }) {
  const { document } = sound;
  const script = useMemo(() => createStepsModel(sound), [sound]);
  const pointed = useSyncExternalStore(
    script.model.subscribe,
    script.pointed,
    script.pointed
  );
  useEffect(() => {
    const agent = getAgent();
    const stops = [agent.register(document), agent.register(script.model)];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [document, script]);
  // The script's state is another at each change: of its text, of the step shown.
  const state = useSyncExternalStore(
    document.subscribe,
    document.get,
    document.get
  );
  const edited = useSyncExternalStore(
    document.subscribe,
    document.edited,
    document.edited
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: the steps are read from the script as it is
  const steps = useMemo(() => stepsOf(sound), [edited, sound, state]);
  if (!steps.length) {
    return null;
  }
  return (
    <ol
      aria-label="Script"
      className="flex shrink-0 gap-1 overflow-x-auto border-t px-3 py-2"
    >
      {steps.map((step) => (
        <li key={step.index}>
          <StepButton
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

/** A step of the script: its marks over the sound while it is pointed at, kept once it is pressed. One not heard, turned off or after the step shown, is faint. */
function StepButton({
  point,
  pointed,
  sound,
  step: { call, heard, index, words },
}: {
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
      className={cn("font-mono text-xs", !heard && "text-muted-foreground/60")}
      onBlur={back}
      onClick={press}
      onFocus={show}
      onPointerEnter={show}
      onPointerLeave={back}
      size="sm"
      title={words}
      variant={pointed === index ? "secondary" : "ghost"}
    >
      {call}
    </Button>
  );
}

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
    cues,
    editTrack,
    guides,
    mark,
    markers: placed,
    player,
    recorder,
    scrub,
    settings,
  } = sound;
  const tracksSet = useSyncExternalStore(settings.subscribe, settings.get);
  const recording = useSyncExternalStore(recorder.subscribe, recorder.get);
  const places = useSyncExternalStore(placed.subscribe, placed.get);
  const hand = useSyncExternalStore(cues.subscribe, cues.get);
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
        guides,
        mark,
        markers: placed,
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
    framework,
    guides,
    loop,
    mark,
    markers,
    placed,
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
        thumb={false}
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

/** What audio.js says of a script it could not make, beside a step an agent wrote. */
function Refused({ children }: { children: string }) {
  return children ? (
    <p
      className="shrink-0 border-t px-3 py-2 text-destructive text-sm"
      role="status"
    >
      {children}
    </p>
  ) : null;
}

/** What is made of a sound's script, made again at each change of what is heard of it; and what audio.js said of the last it could not make. */
function useMade(sound: Sound | null) {
  const [made, setMade] = useState<{
    audio: Audio | null;
    refused: string;
    sound: Sound;
  } | null>(null);
  useEffect(() => {
    if (!sound) {
      return;
    }
    let gone = false;
    const { document } = sound;
    const show = (samples: Audio | null) => {
      if (!gone) {
        // Another made since, or none: the one before stays.
        setMade((before) => ({
          audio: samples ?? (before?.sound === sound ? before.audio : null),
          refused: sound.error(),
          sound,
        }));
      }
    };
    sound.ready.then(show).catch(() => undefined);
    let last = document.heard();
    let queued = false;
    // The changes of one gesture are made once, and a change of what is not heard is not.
    const settle = () => {
      queued = false;
      if (!gone && document.heard() !== last) {
        last = document.heard();
        sound
          .run()
          .then(show)
          .catch(() => undefined);
      }
    };
    const stop = document.subscribe(() => {
      if (!queued) {
        queued = true;
        queueMicrotask(settle);
      }
    });
    return () => {
      gone = true;
      stop();
    };
  }, [sound]);
  // Never what another sound was made of, not even for a frame.
  const own = made && made.sound === sound ? made : null;
  return { audio: own?.audio ?? null, refused: own?.refused ?? "" };
}

/**
 * An audio editor over a sound: audio.js makes it from a script, two of its
 * samples mixed or one alone, and each edit made on the waveform is a step of
 * that script, made again and heard. The transport plays, pauses, loops,
 * records and seeks it. The sound is the registry's `audio-editor-sound`, the
 * same for the three frameworks.
 */
export function AudioEditorBench({ onSettingsChange, settings }: BenchProps) {
  const loop = useMemo(() => createLoopStore(), []);
  const [sound, setSound] = useState<Sound | null>(null);
  const { audio, refused } = useMade(sound);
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
  const scrubbed = chosen(settings, "scrub", valuesOf(SOUND_HELD));
  useEffect(() => {
    sound?.scrubBy(scrubMethodOf(scrubbed));
  }, [scrubbed, sound]);
  const auditioned =
    chosen(settings, "audition", valuesOf(EDIT_HEARD)) === "on";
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
    const made = createSound({
      context: () => webAudio.getContext(),
      script: scriptOf(several),
      sources: sourcesOf,
    });
    setSound(made);
    return () => {
      made.dispose();
      setSound(null);
    };
  }, [several]);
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
    <div className="flex h-full w-full flex-col">
      <div className="@container/bar sticky top-0 z-10 flex min-h-12 shrink-0 items-center justify-between gap-6 border-b bg-background px-3 py-2">
        {sound ? <Bar framework={framework} loop={loop} sound={sound} /> : null}
        {sound ? <HistoryButtons history={sound.document.history} /> : null}
      </div>
      <div className="relative min-h-0 flex-1" onPointerDownCapture={seen}>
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
      </div>
      <Refused>{refused}</Refused>
      {sound ? <ScriptSteps sound={sound} /> : null}
    </div>
  );
}
