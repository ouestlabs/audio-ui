import type { Settings } from "@/lab/types";

/** The transport bar as an app would write it, over a player, for these settings. */
export function audioEditorCode(settings: Settings) {
  if (settings.web) {
    return `import "@/components/audio-ui/transport/web";
import { playerOf } from "@/lib/models/player";

const sound = document.querySelector("audio-sound");
const bar = document.createElement("audio-ui-transport");
bar.setAttribute("tempo", "120");
Object.assign(bar, { player: playerOf(sound) });
document.body.append(bar);`;
  }
  if (settings.vue) {
    return `<script setup lang="ts">
import { Transport } from "@/components/audio-ui/transport/vue";
import { playerOf } from "@/lib/models/player";

const player = playerOf(document.querySelector("audio-sound"));
</script>

<template>
  <Transport aria-label="Transport" :player="player" :tempo="120" />
</template>`;
  }
  return `import { Transport } from "@/components/audio-ui/transport";
import { playerOf } from "@/lib/models/player";

const player = playerOf(document.querySelector("audio-sound"));

<Transport aria-label="Transport" player={player} tempo={120} />`;
}
