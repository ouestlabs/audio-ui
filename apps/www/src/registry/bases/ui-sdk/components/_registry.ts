import type { RegistryItem } from "shadcn/schema";
import { UI_SDK } from "../../items";

/** The blocks only UI SDK can make: served by its styles alone. */
export const components: RegistryItem[] = [
  {
    categories: ["audio-editor", "waveform"],
    description:
      "An audio editor over one sound: audio.js opens it from a script, a sample of its own until another is opened from the sound's name (a file, an empty sound, or one of audio.js's generators: a tone, noise, a sweep, a pluck, a bell, a kick, a game sound, a click track) or a file is dropped on the editor, and each edit made on the waveform (a level, a fade, a cut, a length, a pitch, a paste, a take from the microphone) is a line of that script, made again and heard. The bar is one row: the transport plays, loops and records it, the sound's name at its end, then Edit…, undo and redo, Before, Save and the code, which go into the transport's ⋯ where the row has no room for them, Edit… staying; Edit… is audio.js's list of edits, a search over every edit audio.js makes, each with its glyph and its values: Suggested (or what one does to the selection), Recipes (the automatic edit, then a goal's whole chain each) and a row a kind (silence, level, filter, dynamics, repair, time and pitch, effect, color, reverb, space) opening its edits, a row's value dragged across to set it, each pressed made over the selection or all of the sound; the pause under the pointer shows its length; a right-click on the sound offers its edits, with their keys, and audio.js's processes of a stretch (Normalize, the clicks taken out, a stretch rebuilt from around it). Before plays the sound as it was, at the loudness of the edits; Save encodes the sound as audio.js made it in the format picked from its menu (WAV, FLAC, MP3, OGG or AIFF) and downloads it; the code shows its script, highlighted, to copy. Under the sound, a status bar as audio.js's, each value a popup: its level (peak, RMS or loudness), its rate (resampled to a common rate or one written in) and its channels (mixed down or up, swapped, a side's polarity flipped), their facts pointed at, then the view. Every edit is a step of undo",
    files: [
      {
        path: "components/audio-editor/react/block-audio-editor.tsx",
        type: "registry:block",
      },
    ],
    meta: {
      hint: "Select a stretch of the sound: its corners fade it, its pill sets its level, a drag moves it, Alt and a drag on its end changes its length. Delete takes it out, K keeps it alone, Cmd/Ctrl + C, X and V copy, cut and paste, M puts a marker. Right-click the sound for its edits, Normalize and the clicks taken out; E or Edit… finds any of audio.js's edits, a recipe or a kind's edits, over the selection or all of the sound; drag a row's value across to set it before pressing the row. Hold the caret to hear a moment. Space plays and pauses, L loops, F9 records, Cmd/Ctrl + Z undoes. Press the sound's name for a file, an empty sound or one of audio.js's generators, or drop an audio file on the editor. B hears it before the edits, Save downloads it, the code button shows its script. Point at the level, the rate or the channels for their facts, press them to change them; the glyph at the end of the status bar switches the view.",
    },
    name: "block-audio-editor",
    dependencies: ["@audio-ui/icons", `@ui-sdk/core@${UI_SDK}`],
    registryDependencies: [
      "@audio-ui/menu-select",
      "@audio-ui/choice-menu",
      "@audio-ui/history-buttons",
      "@audio-ui/transport",
      "@audio-ui/use-tanstack-highlighted-code",
      "@audio-ui/waveform",
      "@audio-ui/audio-editor",
      "@audio-ui/audio-editor-sound",
      "@audio-ui/audio-export",
      "@audio-ui/demo-samples",
      "@audio-ui/web-audio",
      "@shadcn/button",
      "@shadcn/code-block",
      "@shadcn/command",
      "@shadcn/context-menu",
      "@shadcn/dropdown-menu",
      "@shadcn/input-group",
      "@shadcn/kbd",
      "@shadcn/popover",
      "@shadcn/toggle",
      "@shadcn/tooltip",
    ],
    type: "registry:block",
  },
];
