import type { Settings } from "@/lab/types";

/** The mark as an app would write it, for these settings. */
export function markCode(settings: Settings) {
  if (settings.web) {
    return `<audio-ui-mark class="text-9xl" look='{"window":"hann","gradient":"bartlett"}'></audio-ui-mark>`;
  }
  if (settings.vue) {
    return `<Mark class="text-9xl" :look="{ window: 'hann', gradient: 'bartlett' }" />`;
  }
  return `<Mark className="text-9xl" look={{ window: "hann", gradient: "bartlett" }} />`;
}
