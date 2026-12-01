import { parameterField } from "@/components/audio-ui/parameter-field/web";
import { buttonVariants } from "@/components/ui/button";
import { toggleVariants } from "@/components/ui/toggle";
import { cn } from "@/lib/utils";
import type { Transport } from "@/models/transport";
import { watchPosition } from "@/models/transport";
import { bindParameter } from "@/models/web";

/**
 * A transport bar of plain elements: a play button, a loop button, the
 * position, and ui-sdk's number input for the tempo, each bound to the
 * transport. Returns them, and how to take them away.
 */
export function mountTransportElements(into: Element, transport: Transport) {
  const play = document.createElement("button");
  const loop = document.createElement("button");
  const position = document.createElement("output");
  const field = parameterField("Tempo", { unit: "BPM" });
  for (const button of [play, loop]) {
    button.type = "button";
    button.setAttribute("data-agent-hidden", "");
  }
  play.className = cn(buttonVariants({ size: "sm" }));
  loop.className = cn(toggleVariants({ size: "sm", variant: "outline" }));
  position.className = "w-16 font-mono text-sm tabular-nums";
  const row = document.createElement("div");
  row.className = "flex items-center gap-3";
  const sized = document.createElement("div");
  sized.className = "w-44";
  sized.append(field);
  play.setAttribute("data-slot", "button");
  loop.setAttribute("data-slot", "toggle");
  row.append(play, loop, position, sized);
  into.append(row);

  const show = () => {
    const { loop: looping, playing } = transport.state();
    play.textContent = playing ? "Stop" : "Play";
    loop.textContent = "Loop";
    loop.setAttribute("aria-pressed", String(looping.on));
  };
  show();
  const onPlay = (event: MouseEvent) => {
    const origin = { source: event.detail === 0 ? "keyboard" : "mouse" };
    if (transport.state().playing) {
      transport.stop(origin);
    } else {
      transport.play(origin);
    }
  };
  const onLoop = (event: MouseEvent) => {
    const origin = { source: event.detail === 0 ? "keyboard" : "mouse" };
    const { loop: looping } = transport.state();
    if (looping.on) {
      transport.loop(false, undefined, origin);
    } else {
      transport.loop(looping.start, looping.end, origin);
    }
  };
  play.addEventListener("click", onPlay);
  loop.addEventListener("click", onLoop);
  const stops = [
    transport.subscribe(show),
    watchPosition(transport, (text) => {
      position.value = text;
    }),
    bindParameter(field, transport.tempo, "field"),
  ];
  return {
    elements: { field, loop, play, position },
    remove: () => {
      for (const stop of stops) {
        stop();
      }
      play.removeEventListener("click", onPlay);
      loop.removeEventListener("click", onLoop);
      row.remove();
    },
  };
}
