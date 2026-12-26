import { MARK_LOBES, MARK_STROKE, MARK_VIEWBOX } from "@audio-ui/brand";
import type { CSSProperties } from "react";
import { lerp, MOTION, ramp } from "./motion.ts";

/** The mark's width beside the name, in em, as the site's wordmark sets it. */
const MARK_EM = 0.92;
/** What parts the mark from the name, in em. */
const GAP_EM = 0.2;

/** The site's mark: half a wave above the axis, half below. */
export function Logo({ size, style }: { size: number; style?: CSSProperties }) {
  return (
    <svg
      aria-hidden="true"
      className="block shrink-0 fill-current stroke-current"
      height={size}
      strokeWidth={MARK_STROKE}
      style={style}
      viewBox={MARK_VIEWBOX}
      width={size}
    >
      {MARK_LOBES.map((d) => (
        <path d={d} key={d} />
      ))}
    </svg>
  );
}

/**
 * How the mark enters, wherever it appears: it comes into focus, grows from
 * 94% and settles with a short clockwise turn.
 * `progress` is already eased.
 */
export function glyphEntrance(progress: number): CSSProperties {
  return {
    filter: progress < 1 ? `blur(${6 * (1 - progress)}px)` : undefined,
    opacity: progress,
    transform: `rotate(${lerp(-24, 0, progress)}deg) scale(${lerp(0.94, 1, progress)})`,
  };
}

/**
 * `text` in the wordmark's heavy sans, each letter rising out of a mask from `t` = 0 and,
 * with `leave`, the whole word fading out from there, in one piece. The
 * wordmark is `"Audio UI"`.
 */
export function Rise({
  leave,
  size,
  t,
  text,
}: {
  leave?: number;
  size: number;
  t: number;
  text: string;
}) {
  // Out faster than in, and blurred so it reads as one fade, not letters vanishing.
  const out = leave === undefined ? 0 : MOTION.enter(ramp(t - leave, 0.35));
  return (
    <div
      className="flex overflow-hidden whitespace-nowrap font-semibold font-site-sans leading-none tracking-[-0.05em]"
      style={{
        fontSize: size,
        marginBottom: -size * 0.16,
        filter: out > 0 ? `blur(${4 * out}px)` : undefined,
        opacity: 1 - out,
        paddingBottom: size * 0.16,
        transform: `translateY(${-0.06 * size * out}px)`,
      }}
    >
      {[...text].map((letter, index) => {
        const rise = MOTION.enter(ramp(t - index * 0.04, 0.6));
        return (
          <span
            className="inline-block"
            // biome-ignore lint/suspicious/noArrayIndexKey: a letter never moves within the text
            key={index}
            style={{
              transform: `translateY(${(1 - rise) * 115}%)`,
            }}
          >
            {/* A lone space in an inline block collapses: a non-breaking one keeps the gap between words. */}
            {letter.replace(" ", "\u00a0")}
          </span>
        );
      })}
    </div>
  );
}

const CHARACTERS_PER_SECOND = 30;
const BLINKS_PER_SECOND = 2.4;

/** Text typed in from `t` = 0, the caret blinking once it is done. */
export function Typed({
  caretHeight,
  t,
  text,
}: {
  caretHeight: number;
  t: number;
  text: string;
}) {
  const shown = Math.floor(Math.max(t, 0) * CHARACTERS_PER_SECOND);
  const done = shown >= text.length;
  const blinkOn = Math.floor(t * BLINKS_PER_SECOND) % 2 === 0;
  // Nothing before typing starts; then it blinks once the text is in.
  let caret = 1;
  if (t < 0) {
    caret = 0;
  } else if (done && !blinkOn) {
    caret = 0.15;
  }
  return (
    <span className="relative inline-flex items-center whitespace-pre">
      <span>{text.slice(0, shown)}</span>
      {/* Out of the flow: the text alone sets the width, the caret follows it. */}
      <span
        className="-translate-y-1/2 absolute top-1/2 left-full ml-1 w-0.5 bg-foreground"
        style={{
          height: caretHeight,
          opacity: caret,
        }}
      />
    </span>
  );
}

/**
 * The mark and "Audio UI" side by side, in the proportions of the site's
 * wordmark. Letters rise from `t` when it is given.
 */
export function Lockup({
  iconStyle,
  size,
  t = Number.POSITIVE_INFINITY,
}: {
  iconStyle?: CSSProperties;
  size: number;
  t?: number;
}) {
  return (
    <div className="flex items-center" style={{ gap: size * GAP_EM }}>
      <Logo size={size * MARK_EM} style={iconStyle} />
      <Rise size={size} t={t} text="Audio UI" />
    </div>
  );
}

/** "Audio UI" in the wordmark's Geist, in em. */
const WORDMARK_EM = 3.58;
/** Every Geist Mono character, in em. */
export const MONO_ADVANCE_EM = 0.6;

/**
 * An address typed under a `Lockup` of the same `size`, set to span exactly
 * what the lockup shows, from the mark to the end of the name. It types from
 * that box's left edge.
 */
export function LockupUrl({
  size,
  t,
  text,
}: {
  size: number;
  t: number;
  text: string;
}) {
  const ink = size * (MARK_EM + GAP_EM + WORDMARK_EM);
  const fontSize = ink / (text.length * MONO_ADVANCE_EM);
  return (
    <div
      className="font-mono text-muted-foreground leading-none"
      style={{ fontSize, width: ink }}
    >
      <Typed caretHeight={fontSize * 1.05} t={t} text={text} />
    </div>
  );
}
