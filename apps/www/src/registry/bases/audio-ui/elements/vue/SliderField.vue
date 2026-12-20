<script lang="ts" setup>
import type { Glyph } from "@audio-ui/icons";
import { info } from "@audio-ui/icons/glyphs";
import { iconVNode } from "@audio-ui/icons/vue";
import type { ChangeDetails } from "@ui-sdk/core";
import { parseNumber } from "@ui-sdk/core/number";
import {
  createSliderController,
  Slider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
  SliderValue,
} from "@ui-sdk/vue/slider";
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipTrigger,
} from "@ui-sdk/vue/tooltip";
import { computed, ref } from "vue";

/** Text that is a number and nothing else, read when the locale's reading fails: `2.5`, `2,5`. */
const PLAIN_NUMBER = /^\s*[-+]?\d+(?:[.,]\d+)?\s*$/;

/** The keys on the slider that open its value for typing. */
const TYPE_KEYS = new Set(["Enter", "F2"]);

/** A value typed in, read by `parse` when it is given, as the locale writes a number or plainly otherwise; `undefined` for text that is no value. */
const typedNumber = (
  text: string,
  parse?: (text: string) => number | undefined
) => {
  if (parse) {
    const value = parse(text);
    return Number.isFinite(value) ? value : undefined;
  }
  const read =
    parseNumber(text) ??
    (PLAIN_NUMBER.test(text)
      ? Number.parseFloat(text.replace(",", "."))
      : null);
  return read !== null && Number.isFinite(read) ? read : undefined;
};

const props = withDefaults(
  defineProps<{
    /** The value it starts at, when it keeps its own value. */
    defaultValue?: number;
    disabled?: boolean;
    /** Writes the value, at the end of the field and as the slider's value text: a unit, a sign, a pan's side. */
    format?: (value: number) => string;
    /** A short note on what the setting does, shown by an info button after its name. */
    hint?: string;
    /** A glyph before its name, from `@audio-ui/icons`. */
    icon?: Glyph;
    /** Names the field, shown at its start: the slider's accessible name too. */
    label: string;
    /** What Shift and the Page keys step by. */
    largeStep?: number;
    max?: number;
    min?: number;
    /** Where the fill starts, as a value: at 0 for a pan, the fill goes left or right from the centre, marked. @default min */
    origin?: number;
    /** Reads what is typed, when `format` writes more than a number: the value, or `undefined` for text that is none. The typing then opens on the text `format` writes. */
    parse?: (text: string) => number | undefined;
    /** "sm" for a dense panel. */
    size?: "default" | "sm";
    step?: number;
    /** The value, when it is held outside. */
    value?: number;
  }>(),
  { disabled: false, max: 100, min: 0, size: "default", step: 1 }
);

const emit = defineEmits<{
  /** Every change, as a press, a drag or a key goes. */
  valueChange: [value: number, details: ChangeDetails];
  /** A gesture that changed the value ended: a drag let go, a key. */
  valueCommit: [value: number];
}>();

const own = ref(props.value ?? props.defaultValue ?? props.min);
const current = computed(() => props.value ?? own.value);

/** Where a value sits along the field, in percent. */
const percentOf = (value: number) =>
  props.max > props.min
    ? Math.min(
        100,
        Math.max(0, ((value - props.min) / (props.max - props.min)) * 100)
      )
    : 0;
const from = computed(() =>
  props.origin === undefined ? null : percentOf(props.origin)
);
// The fill from the origin, as the track's variables: ui-sdk keeps a style it sets on its own parts.
const span = computed(() => {
  if (from.value === null) {
    return;
  }
  const at = percentOf(current.value);
  return {
    "--slider-field-from": `${Math.min(at, from.value)}%`,
    "--slider-field-size": `${Math.abs(at - from.value)}%`,
  };
});

const onValueChange = (next: number | number[], details: ChangeDetails) => {
  const value = Array.isArray(next) ? (next[0] ?? props.min) : next;
  emit("valueChange", value, details);
  if (!details.canceled) {
    own.value = value;
  }
};
const onValueCommit = (next: number | number[]) => {
  emit("valueCommit", Array.isArray(next) ? (next[0] ?? props.min) : next);
};

// Moves the slider from the value typed in.
const controller = createSliderController<number>();
// The text being typed into the value, or null when it shows the value.
const typing = ref<string | null>(null);
const refused = ref(false);
// Set once the typing is over, so the focus leaving the closing input takes nothing again.
let done = true;

const open = (written: string | null) => {
  if (props.disabled) {
    return;
  }
  done = false;
  refused.value = false;
  typing.value = (props.parse && written) || String(controller.getValue());
};
const close = (refocus: boolean) => {
  done = true;
  typing.value = null;
  refused.value = false;
  if (refocus) {
    controller.focus();
  }
};
/** Enter or F2 on the slider opens its value for typing. */
const openKey = (event: KeyboardEvent) => {
  if (TYPE_KEYS.has(event.key) && typing.value === null) {
    event.preventDefault();
    // The slider's value text is what `format` writes, which `parse` reads.
    open((event.target as Element).getAttribute("aria-valuetext"));
  }
};
/** Takes the text typed in: a number moves the slider and commits, other text is refused, or left when the focus goes. */
const take = (text: string, event: Event, leaving: boolean) => {
  if (done) {
    return;
  }
  const typed = typedNumber(text, props.parse);
  if (typed === undefined) {
    if (leaving) {
      close(false);
    } else {
      refused.value = true;
    }
    return;
  }
  // The slider tells the value it took as a change, which `own` holds then.
  if (controller.setValue(typed, { event, reason: "imperative" })) {
    emit("valueCommit", own.value);
  }
  close(!leaving);
};
const typeKey = (event: KeyboardEvent) => {
  const input = event.currentTarget as HTMLInputElement;
  if (event.key === "Enter") {
    event.preventDefault();
    take(input.value, event, false);
  } else if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    close(true);
  }
};
const retype = (event: Event) => {
  typing.value = (event.currentTarget as HTMLInputElement).value;
  refused.value = false;
};
const focusTyping = (input: unknown) => {
  if (input instanceof HTMLInputElement) {
    input.focus();
    input.select();
  }
};

/** A glyph, drawn at its slot's size. */
const GlyphOf = (attrs: { glyph: Glyph }) =>
  iconVNode(attrs.glyph, { size: "100%" });
</script>

<template>
  <div data-slot="slider-field" :data-size="size">
    <Slider
      :controller="controller"
      :disabled="disabled"
      :format="format"
      :large-step="largeStep"
      :max="max"
      :min="min"
      :step="step"
      :value="current"
      @value-change="onValueChange"
      @value-commit="onValueCommit"
    >
      <span aria-hidden="true" data-slot="slider-field-label"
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
      <SliderControl>
        <SliderTrack :style="span">
          <SliderIndicator v-if="from === null" />
          <template v-else>
            <span
              aria-hidden="true"
              data-slot="slider-field-origin"
              :style="{ insetInlineStart: `${from}%` }"
            />
            <span aria-hidden="true" data-slot="slider-field-fill" />
          </template>
          <!-- The value's own input, which takes the keys: the fill's end shows where it is. -->
          <SliderThumb :aria-label="label" @keydown="openKey" />
        </SliderTrack>
      </SliderControl>
      <SliderValue aria-hidden="true" v-if="typing === null" />
      <input
        data-slot="slider-field-input"
        enterkeyhint="done"
        inputmode="decimal"
        v-else
        :aria-invalid="refused || undefined"
        :aria-label="label"
        :ref="focusTyping"
        :value="typing"
        @blur="take(($event.currentTarget as HTMLInputElement).value, $event, true)"
        @input="retype"
        @keydown="typeKey"
      >
    </Slider>
  </div>
</template>
