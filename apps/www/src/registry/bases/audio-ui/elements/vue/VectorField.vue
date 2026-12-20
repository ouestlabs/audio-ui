<script lang="ts" setup>
import type { Glyph } from "@audio-ui/icons";
import { info, link } from "@audio-ui/icons/glyphs";
import { iconVNode } from "@audio-ui/icons/vue";
import {
  NumberInput,
  NumberInputControl,
  NumberInputScrubArea,
} from "@ui-sdk/vue/number-input";
import { Toggle } from "@ui-sdk/vue/toggle";
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipTrigger,
} from "@ui-sdk/vue/tooltip";
import { computed, ref, watch } from "vue";

const AXES = ["X", "Y", "Z", "W"];

const props = withDefaults(
  defineProps<{
    /** The values at first, one an axis, when the field keeps its own: two to four of them. */
    defaultValue?: number[];
    disabled?: boolean;
    /** A short note on what the setting does, shown by an info button after its name. */
    hint?: string;
    /** A glyph before its name, from `@audio-ui/icons`. */
    icon?: Glyph;
    /** Names the field, shown at its start: each axis is named after it and its letter. */
    label: string;
    /** The letters of the axes, which a drag scrubs. */
    labels?: string[];
    /** A toggle before the axes that, pressed, keeps their proportions. */
    linkable?: boolean;
    max?: number;
    min?: number;
    /** "sm" for a dense panel. */
    size?: "default" | "sm";
    step?: number;
    /** The values, one an axis, when they are held outside. */
    value?: number[];
  }>(),
  {
    defaultValue: () => [0, 0],
    disabled: false,
    labels: () => ["X", "Y", "Z", "W"],
    linkable: false,
    size: "default",
    step: 1,
  }
);

const emit = defineEmits<{
  /** Every change of one axis, as the whole vector. */
  valueChange: [value: number[]];
  /** A gesture that changed it ended: a scrub let go, a step, a value typed. */
  valueCommit: [value: number[]];
}>();

const own = ref<number[]>([...props.defaultValue]);
const vector = computed(() => props.value ?? own.value);
// The vector as it was linked, which the axes keep the proportions of; null when they move alone.
const proportions = ref<readonly number[] | null>(null);
// The vector a change starts from: the latest, as the next change of a scrub comes before the owner's.
let latest = vector.value;
watch(vector, (next) => {
  latest = next;
});

const letterOf = (index: number) =>
  props.labels[index] ?? AXES[index] ?? String(index + 1);

/** `value` on the grid of `step` from `min`, held to the range: a linked axis stays on the values its keys reach. */
const onStep = (value: number) => {
  const base = props.min ?? 0;
  const snapped = base + Math.round((value - base) / props.step) * props.step;
  return Number(
    Math.min(
      props.max ?? Number.POSITIVE_INFINITY,
      Math.max(props.min ?? Number.NEGATIVE_INFINITY, snapped)
    ).toPrecision(12)
  );
};

/** The vector with axis `index` at `next`: alone, or, when linked, with the others scaled as much from the proportions they were linked in, on the step and in the range. An axis linked at zero moves alone. */
const moved = (index: number, next: number) => {
  const linked = proportions.value;
  const from = linked?.[index] ?? 0;
  if (!linked || from === 0) {
    return latest.map((value, i) => (i === index ? next : value));
  }
  const ratio = next / from;
  return latest.map((value, i) =>
    i === index ? next : onStep((linked[i] ?? value) * ratio)
  );
};

const change = (index: number, next: number | null) => {
  if (next === null) {
    return;
  }
  const updated = moved(index, next);
  latest = updated;
  own.value = updated;
  emit("valueChange", updated);
};
// The scrub under way: Escape gives it up, the vector back where the press found it.
let scrub: { canceled: boolean } | null = null;
const commit = () => {
  // A scrub given up commits nothing.
  if (!scrub?.canceled) {
    emit("valueCommit", [...latest]);
  }
};

/**
 * Follows a scrub from the press `down` on an axis letter: Escape gives it up.
 * The scrub ends as when the platform takes the pointer away, then `restore`
 * puts the vector back. The gesture says whether it was given up, so its
 * commit is skipped.
 */
const followScrub = (down: PointerEvent, restore: () => void) => {
  const gesture = { canceled: false };
  const doc = (down.currentTarget as Element).ownerDocument;
  const view = doc.defaultView ?? window;
  const stop = () => {
    doc.removeEventListener("keydown", escape, true);
    doc.removeEventListener("pointerup", lift, true);
    doc.removeEventListener("pointercancel", lift, true);
  };
  const lift = (event: PointerEvent) => {
    if (event.pointerId === down.pointerId) {
      stop();
    }
  };
  const escape = (key: KeyboardEvent) => {
    if (key.key !== "Escape") {
      return;
    }
    key.preventDefault();
    key.stopPropagation();
    gesture.canceled = true;
    doc.dispatchEvent(
      new view.PointerEvent("pointercancel", { pointerId: down.pointerId })
    );
    restore();
  };
  doc.addEventListener("keydown", escape, true);
  doc.addEventListener("pointerup", lift, true);
  doc.addEventListener("pointercancel", lift, true);
  return gesture;
};

const scrubFrom = (down: PointerEvent) => {
  if (down.button !== 0 || props.disabled) {
    return;
  }
  const from = latest;
  scrub = followScrub(down, () => {
    latest = from;
    own.value = [...from];
    emit("valueChange", [...from]);
  });
};
const setLinked = (pressed: boolean) => {
  proportions.value = pressed ? latest : null;
};

const Link = () => iconVNode(link, { size: "100%" });

/** A glyph, drawn at its slot's size. */
const GlyphOf = (attrs: { glyph: Glyph }) =>
  iconVNode(attrs.glyph, { size: "100%" });
</script>

<template>
  <div
    data-slot="vector-field"
    role="group"
    :aria-label="label"
    :data-disabled="disabled ? '' : undefined"
    :data-size="size"
  >
    <span aria-hidden="true" data-slot="vector-field-label"
      ><span aria-hidden="true" data-slot="setting-field-icon" v-if="icon"
        ><GlyphOf :glyph="icon" /></span
      >{{ label }}</span
    >
    <Tooltip toggleable v-if="hint">
      <TooltipTrigger
        data-part="setting-field-hint"
        :aria-label="`About ${label}`"
        ><span aria-hidden="true" data-slot="setting-field-hint-icon"
          ><GlyphOf :glyph="info" /></span
        ></TooltipTrigger
      >
      <TooltipContent data-part="setting-field-hint"
        >{{ hint }}<TooltipArrow /></TooltipContent
      >
    </Tooltip>
    <div data-slot="vector-field-axes">
      <Toggle
        v-if="linkable"
        :aria-label="`Link ${label}`"
        :disabled="disabled"
        :pressed="proportions !== null"
        @pressed-change="setLinked"
      >
        <span aria-hidden="true" data-slot="vector-field-link-icon"
          ><Link /></span
        >
      </Toggle>
      <NumberInput
        v-for="(axis, index) in vector"
        :key="letterOf(index)"
        :disabled="disabled"
        :large-step="step * 10"
        :max="max"
        :min="min"
        :step="step"
        :value="axis"
        :wheel="false"
        @value-change="(next: number | null) => change(index, next)"
        @value-commit="commit"
      >
        <NumberInputScrubArea aria-hidden="true" @pointerdown="scrubFrom">
          <span data-slot="vector-field-letter">{{ letterOf(index) }}</span>
        </NumberInputScrubArea>
        <NumberInputControl :aria-label="`${label} ${letterOf(index)}`" />
      </NumberInput>
    </div>
  </div>
</template>
