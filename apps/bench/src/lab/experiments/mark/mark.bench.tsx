import { useCallback, useEffect, useRef, useState } from "react";
import { looks, type MarkLook } from "@/components/audio-ui/mark/core";
import {
  DITHERS,
  SCREENS,
  SIGNALS,
  WINDOWS,
} from "@/components/audio-ui/mark/core/audiojs/logo.ts";
import { Mark } from "@/components/audio-ui/mark/react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Result } from "@/lab/experiments/result";
import type { BenchProps } from "@/lab/types";

const SIGNAL_NAMES = Object.keys(SIGNALS);
const PRINTS = ["smooth", ...DITHERS.slice(1), ...SCREENS];

/** One choice of the look, as a select named for it. */
function Pick({
  label,
  onChange,
  options,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  options: string[];
  value: string;
}) {
  const choose = useCallback(
    (next: string | null) => {
      if (next) {
        onChange(next);
      }
    },
    [onChange]
  );
  return (
    <Select
      items={options.map((name) => ({ label: name, value: name }))}
      onValueChange={choose}
      value={value}
    >
      <SelectTrigger aria-label={label} className="min-w-0">
        <span className="text-foreground/60">{label}</span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((name) => (
          <SelectItem key={name} label={name} value={name}>
            {name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** The mark as a Vue component or a custom element, made in the browser only, and told the look it is given. */
function Mounted({
  look,
  mount,
}: {
  look: MarkLook;
  mount: (
    into: Element,
    look: MarkLook
  ) => Promise<{
    remove: () => void;
    setLook: (look: MarkLook) => void;
  }>;
}) {
  const into = useRef<HTMLDivElement>(null);
  const handle = useRef<{ setLook: (look: MarkLook) => void }>(null);
  const first = useRef(look);
  useEffect(() => {
    const host = document.createElement("div");
    into.current?.append(host);
    let remove: (() => void) | undefined;
    let gone = false;
    mount(host, first.current).then((made) => {
      if (gone) {
        made.remove();
        return;
      }
      ({ remove } = made);
      handle.current = made;
    });
    return () => {
      gone = true;
      handle.current = null;
      remove?.();
      host.remove();
    };
  }, [mount]);
  useEffect(() => {
    handle.current?.setLook(look);
  }, [look]);
  return <div ref={into} />;
}

const mountVue = async (into: Element, look: MarkLook) =>
  (await import("@/lab/experiments/mark/mark.vue")).mountMarkVue(into, look);
const mountWeb = async (into: Element, look: MarkLook) =>
  (await import("@/lab/experiments/mark/mark.web")).mountMarkElement(
    into,
    look
  );

/**
 * The mark, large, and the choices that make its look: a signal through a
 * window, filled with a gradient, printed. Pick a look and copy what it reads.
 */
export function MarkBench({ settings }: BenchProps) {
  const [look, setLook] = useState<MarkLook>({
    ...looks.audioUi,
    print: "smooth",
    signal: "sine",
  });
  const change = (key: keyof MarkLook) => (value: string) =>
    setLook((held) => ({ ...held, [key]: value }));

  let view = <Mark className="text-[10rem] text-foreground" look={look} />;
  if (settings.vue) {
    view = <Mounted look={look} mount={mountVue} />;
  } else if (settings.web) {
    view = <Mounted look={look} mount={mountWeb} />;
  }
  return (
    <div className="flex w-[32rem] max-w-full flex-col items-center gap-8">
      <div className="flex h-56 items-center justify-center">{view}</div>
      <div className="grid w-full grid-cols-2 gap-2">
        <Pick
          label="Signal"
          onChange={change("signal")}
          options={SIGNAL_NAMES}
          value={look.signal ?? "sine"}
        />
        <Pick
          label="Window"
          onChange={change("window")}
          options={WINDOWS}
          value={look.window ?? "hann"}
        />
        <Pick
          label="Gradient"
          onChange={change("gradient")}
          options={WINDOWS}
          value={look.gradient ?? "bartlett"}
        />
        <Pick
          label="Print"
          onChange={change("print")}
          options={PRINTS}
          value={look.print ?? "smooth"}
        />
      </div>
      <Result className="w-full" label="Look" value={JSON.stringify(look)} />
    </div>
  );
}
