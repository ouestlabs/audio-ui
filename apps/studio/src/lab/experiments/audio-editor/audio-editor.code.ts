import { VIEW_KINDS } from "@/components/audio-ui/waveform/core";
import { FREQUENCY_SCALES } from "@/components/audio-ui/waveform/frequencies";
import {
  FRAME_LOOK,
  SPECTROGRAM_LOOK,
  WAVE_LOOK,
} from "@/components/audio-ui/waveform/look";
import {
  frameSettings,
  spectrogramSettings,
  waveSettings,
} from "@/lab/experiments/audio-editor/audio-editor.look";
import {
  scriptOf,
  valuesOf,
} from "@/lab/experiments/audio-editor/audio-editor.model";
import { chosen } from "@/lab/lib/search";
import type { Settings } from "@/lab/types";
import { EDIT_HEARD, GUIDES, SOUND_HELD } from "@/lib/audio-editor";
import { DEMO_SAMPLE_FILES } from "@/lib/demo-samples";

/** `text` where `condition` holds, nothing otherwise. */
const when = (condition: unknown, text: string) => (condition ? text : "");

/** The keys of a look that are not its defaults, as an object's text; `""` with none. */
function changedIn(look: object, initial: object) {
  const before = new Map<string, unknown>(Object.entries(initial));
  const changed = Object.entries(look).filter(
    ([key, value]) => value !== before.get(key)
  );
  return changed.length
    ? `{ ${changed.map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join(", ")} }`
    : "";
}

/** What the waveform is set to past its defaults: each property and its value, as code. */
function setOf(settings: Settings): [name: string, value: string][] {
  const view = chosen(settings, "view", VIEW_KINDS);
  const scale = chosen(settings, "frequencyScale", FREQUENCY_SCALES);
  const all: [string, string][] = [
    ["view", when(view !== "wave", `"${view}"`)],
    ["frequencyScale", when(scale !== FREQUENCY_SCALES[0], `"${scale}"`)],
    ["waveLook", changedIn(waveSettings.read(settings), WAVE_LOOK)],
    [
      "spectrogramLook",
      changedIn(spectrogramSettings.read(settings), SPECTROGRAM_LOOK),
    ],
    ["frameLook", changedIn(frameSettings.read(settings), FRAME_LOOK)],
  ];
  return all.filter(([, value]) => value !== "");
}

/** The sound, what it is set to, its script made again as it changes, and the agent: the same in every framework. */
function headOf(settings: Settings) {
  const held = chosen(settings, "scrub", valuesOf(SOUND_HELD));
  const guided = chosen(settings, "guides", valuesOf(GUIDES));
  const heard = chosen(settings, "audition", valuesOf(EDIT_HEARD));
  const several = Boolean(settings.tracks);
  const sources = [
    `"${DEMO_SAMPLE_FILES.chime}": demoSample("chime")`,
    ...(several
      ? [`"${DEMO_SAMPLE_FILES.handpan}": demoSample("handpan")`]
      : []),
  ];
  const script = scriptOf(several);
  return `// The sound: audio.js makes it from its script, which each edit of the waveform is written into.
const sound = createSound({
  context: () => webAudio.getContext(),
  script: ${several ? `\`${script}\`` : `"${script}"`},
  sources: () => ({ ${sources.join(", ")} }),
});
const { document: script, player } = sound;
${when(
  held !== SOUND_HELD.default,
  `// How a moment held is heard.
sound.scrubBy(${held === "off" ? "null" : `"${held}"`});
`
)}${when(
  heard === "off",
  `// An edit is heard once it is made, not while it is.
sound.auditionBy(false);
`
)}${when(
  guided !== GUIDES.default,
  `// Whose edits are marked over the sound.
sound.guides.by("${guided}");
`
)}
// Made again at each change of what is heard of the script; a newer change takes the place of the one being made.
function followSound(show) {
  let last = script.heard();
  sound.ready.then((audio) => audio && show(audio));
  return script.subscribe(() => {
    if (script.heard() !== last) {
      last = script.heard();
      sound.run().then((audio) => audio && show(audio));
    }
  });
}

// An agent writes the script: it adds a call, sets an argument, moves a step, turns it off.
const agent = createModelAgent({ page: createAgent() });
agent.register(script);
`;
}

/** The painters a waveform draws its sound with: React's element has them of its own. */
const PAINT = `// The wave and the spectrogram drawn on the GPU, coloured and weighted by the engine's analysis.
const paint = createWaveformPaint({ stretches: createSpectralStretches, weigh: weighedLeaves });
`;

/** The imports of the painters. */
const PAINT_IMPORTS = `
import { createSpectralStretches, weighedLeaves } from "@/lib/engine/analysis";
import { createWaveformPaint } from "@/lib/webgl/editor";`;

/** The imports of what the head binds, `more` from the editor's lib. */
const importsOf = (more: readonly string[]) =>
  `import { ${["TEMPO", ...more].sort().join(", ")} } from "@/lib/audio-editor";
import { createSound } from "@/lib/audio-editor-sound";
import { demoSample } from "@/lib/demo-samples";
import { createModelAgent } from "@/lib/models/agent";
import { positionOf } from "@/lib/models/player";
import { webAudio } from "@/lib/web-audio";`;

/** The audio editor as an app would write it for these settings: its sound, its transport, its history and its waveform. */
export function audioEditorCode(settings: Settings) {
  if (settings.web) {
    return webCode(settings);
  }
  return settings.vue ? vueCode(settings) : reactCode(settings);
}

/** The gain line kept to its samples where the bench shows none. */
const shownOf = (settings: Settings, audio: string) =>
  settings.gainLine ? audio : `withoutLine(${audio})`;

/** The audio editor in React. */
function reactCode(settings: Settings) {
  const set = setOf(settings).map(([name, value]) =>
    value.startsWith('"') ? `${name}=${value}` : `${name}={${value}}`
  );
  const markers = when(
    settings.markers,
    `
          markers={markers}
          onMarkersChange={sound.mark}`
  );
  return `import { createAgent } from "@ui-sdk/react/agent";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { HistoryButtons } from "@/components/audio-ui/history-buttons";
import { Transport } from "@/components/audio-ui/transport";
import { Waveform } from "@/components/audio-ui/waveform";
${importsOf(settings.gainLine ? ["withCues"] : ["withCues", "withoutLine"])}

${headOf(settings)}
// Where the player is, for the playhead.
const source = positionOf(player);
const seek = (time) => {
  player.time = time;
};
const useStore = ({ get, subscribe }) => useSyncExternalStore(subscribe, get, get);

export function AudioEditor() {
  const [made, setMade] = useState(null);
  useEffect(() => followSound(setMade), []);
  // The cues put by hand, the marks of an edit, the take being recorded and what is set of each track.
  const cues = useStore(sound.cues);
  const guides = useStore(sound.guides);
  const recording = useStore(sound.recorder);
  const phase = useStore({ get: sound.recorder.phase, subscribe: sound.recorder.subscribe });
  const trackSettings = useStore(sound.settings);${when(
    settings.markers,
    `
  const markers = useStore(sound.markers);`
  )}
  const audio = useMemo(() => made && withCues(${shownOf(settings, "made")}, cues), [cues, made]);
  return (
    <div>
      <Transport
        aria-label="Transport"
        onRecordingChange={sound.record}
        player={player}
        recordable
        recording={phase !== "idle"}
        recordWaiting={phase === "starting"}
        tempo={TEMPO}
      />
      <HistoryButtons history={script.history} />
      {audio ? (
        <Waveform
          {...audio}
          aria-label="Song"
          editable
          grid
          guides={guides}
          levelRuler${markers}
          onAudition={sound.audition}
          onClipChange={sound.copied}
          onEdit={(edit, { source: by }) => sound.ask(edit, by)}
          onGuidesChange={sound.guides.set}
          onScrub={sound.scrub}
          onTrackChange={sound.editTrack}
          onTrackSettingsChange={sound.settings.set}
          onValueChange={seek}
          recording={recording}
          ruler
          selectable
          source={source}
          thumb={false}
          trackSettings={trackSettings}
          variant="playhead"${set.map((each) => `\n          ${each}`).join("")}
          zoomable
        />
      ) : null}
    </div>
  );
}
`;
}

/** The audio editor in Vue. */
function vueCode(settings: Settings) {
  const set = setOf(settings).map(([name, value]) =>
    value.startsWith('"')
      ? `${name}=${value}`
      : `:${name}="${value.replaceAll('"', "'")}"`
  );
  return `<script setup lang="ts">
import { createAgent } from "@ui-sdk/vue/agent";
import { computed, onScopeDispose, shallowRef } from "vue";
import { Waveform } from "@/components/audio-ui/waveform/Waveform";
import { Transport } from "@/components/audio-ui/transport/Transport";
${importsOf(settings.gainLine ? ["withCues"] : ["withCues", "withoutLine"])}${PAINT_IMPORTS}

${headOf(settings)}
const source = positionOf(player);
${PAINT}const made = shallowRef(null);
onScopeDispose(followSound((audio) => {
  made.value = audio;
}));
// A store of the sound as a ref: the cues put by hand, the marks of an edit, the take being recorded.
const refOf = ({ get, subscribe }) => {
  const value = shallowRef(get());
  onScopeDispose(subscribe(() => {
    value.value = get();
  }));
  return value;
};
const cues = refOf(sound.cues);
const guides = refOf(sound.guides);
const recording = refOf(sound.recorder);
const phase = refOf({ get: sound.recorder.phase, subscribe: sound.recorder.subscribe });
const trackSettings = refOf(sound.settings);${when(
    settings.markers,
    `
const markers = refOf(sound.markers);`
  )}
const audio = computed(() => made.value && withCues(${shownOf(settings, "made.value")}, cues.value));
</script>

<template>
  <Transport
    aria-label="Transport"
    :player="player"
    recordable
    :record-waiting="phase === 'starting'"
    :recording="phase !== 'idle'"
    :tempo="TEMPO"
    @recording-change="sound.record"
  />
  <Waveform.Root
    v-if="audio"
    v-bind="audio"
    editable
    :guides="guides"${when(
      settings.markers,
      `
    :markers="markers"
    @markers-change="sound.mark"`
    )}
    :paint="paint"
    :recording="recording"
    selectable
    :source="source"
    :track-settings="trackSettings"${set.map((each) => `\n    ${each}`).join("")}
    zoomable
    @audition="sound.audition"
    @clip-change="sound.copied"
    @edit="(edit, details) => sound.ask(edit, details.source)"
    @guides-change="sound.guides.set"
    @scrub="sound.scrub"
    @track-change="sound.editTrack"
    @track-settings-change="sound.settings.set"
    @value-change="(time) => { player.time = time }"
  >
    <Waveform.Control aria-label="Song">
      <Waveform.Wave />
      <Waveform.Selection />
      <Waveform.Guides />
      <Waveform.Playhead />
    </Waveform.Control>
    <Waveform.Ruler />
  </Waveform.Root>
</template>
`;
}

/** The audio editor on the web, its custom elements bound to the same sound. */
function webCode(settings: Settings) {
  return `import "@/components/audio-ui/waveform/element";
import "@/components/audio-ui/transport/element";
import { createAgent } from "@ui-sdk/web/agent";
${importsOf(settings.gainLine ? ["withCues"] : ["withCues", "withoutLine"])}${PAINT_IMPORTS}

${headOf(settings)}
const transport = document.querySelector("audio-ui-transport");
Object.assign(transport, { player, recordable: true, tempo: TEMPO });
transport.addEventListener("recordingchange", () => sound.record());
sound.recorder.subscribe(() => {
  const phase = sound.recorder.phase();
  Object.assign(transport, { recording: phase !== "idle", recordWaiting: phase === "starting" });
});

${PAINT}const waveform = document.querySelector("audio-ui-waveform");
Object.assign(waveform, {
  editable: true,
  paint,
  selectable: true,
  source: positionOf(player),
  zoomable: true,${setOf(settings)
    .map(([name, value]) => `\n  ${name}: ${value},`)
    .join("")}
});
// The sound as it was last made, with the cues put by hand.
let made = null;
const draw = () => {
  if (made) {
    const audio = withCues(${shownOf(settings, "made")}, sound.cues.get());
    Object.assign(waveform, audio);
  }
};
followSound((audio) => {
  made = audio;
  draw();
});
sound.cues.subscribe(draw);
// The marks of an edit, the take being recorded and what is set of each track.
const follow = (store, key) => {
  const set = () => Object.assign(waveform, { [key]: store.get() });
  set();
  store.subscribe(set);
};
follow(sound.guides, "guides");
follow(sound.recorder, "recording");
follow(sound.settings, "trackSettings");${when(
    settings.markers,
    `
follow(sound.markers, "markers");
waveform.addEventListener("markerschange", ({ detail }) => sound.mark(detail.value, detail));`
  )}
// What the waveform asks of the sound.
waveform.addEventListener("edit", ({ detail }) => sound.ask(detail.value, detail.source));
waveform.addEventListener("audition", ({ detail }) => sound.audition(detail.value));
waveform.addEventListener("clipchange", ({ detail }) => sound.copied(detail.value));
waveform.addEventListener("guideschange", ({ detail }) => sound.guides.set(detail.value));
waveform.addEventListener("scrub", ({ detail }) => sound.scrub(detail.value, detail));
waveform.addEventListener("trackchange", ({ detail }) => sound.editTrack(detail.value));
waveform.addEventListener("tracksettingschange", ({ detail }) => sound.settings.set(detail.value));
waveform.addEventListener("input", ({ detail }) => {
  player.time = detail.value;
});
`;
}
