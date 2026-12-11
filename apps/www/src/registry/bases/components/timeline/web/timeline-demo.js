import "@/registry/primitives/timeline/web";

/** Draws the timeline into `element`, and returns what takes it away. */
export default function timelineWebDemo(element) {
  element.innerHTML = `
    <audio-ui-timeline class="cn-timeline flex w-full min-w-0 flex-col data-disabled:opacity-50" duration="32" snap-step="1">
      <audio-ui-timeline-viewport class="cn-timeline-viewport relative min-h-0 min-w-0 overscroll-x-contain">
        <audio-ui-timeline-ruler aria-label="Position" class="cn-timeline-ruler h-6 shrink-0 cursor-pointer touch-none select-none"></audio-ui-timeline-ruler>
        <audio-ui-timeline-lane class="cn-timeline-lane h-16">
          <audio-ui-timeline-playhead class="cn-timeline-playhead pointer-events-none inset-y-0 w-px"></audio-ui-timeline-playhead>
          <audio-ui-timeline-clip aria-label="Kick" class="cn-timeline-clip group/clip isolate inset-y-0 touch-none [--clip-fade-top:1.25rem] after:pointer-events-none after:absolute after:inset-0 after:z-40 after:rounded-[inherit] data-dragging:z-10 data-disabled:cursor-not-allowed" clip="kick" default-value='{"start":2,"length":10,"offset":0,"fadeIn":0,"fadeOut":0}'>
            <audio-ui-timeline-clip-header class="cn-timeline-clip-header relative z-10 flex h-5 cursor-grab items-center truncate px-2 text-xs data-dragging:cursor-grabbing data-disabled:cursor-not-allowed" clip="kick">Kick</audio-ui-timeline-clip-header>
            <audio-ui-timeline-clip-trim-start aria-label="Trim start of Kick" class="cn-timeline-clip-handle absolute inset-y-0 z-10 w-2 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0" clip="kick" edge="start"></audio-ui-timeline-clip-trim-start>
            <audio-ui-timeline-clip-trim-end aria-label="Trim end of Kick" class="cn-timeline-clip-handle absolute inset-y-0 z-10 w-2 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0" clip="kick" edge="end"></audio-ui-timeline-clip-trim-end>
          </audio-ui-timeline-clip>
          <audio-ui-timeline-clip aria-label="Fill" class="cn-timeline-clip group/clip isolate inset-y-0 touch-none [--clip-fade-top:1.25rem] after:pointer-events-none after:absolute after:inset-0 after:z-40 after:rounded-[inherit] data-dragging:z-10 data-disabled:cursor-not-allowed" clip="fill" default-value='{"start":14,"length":8,"offset":0,"fadeIn":0,"fadeOut":0}'>
            <audio-ui-timeline-clip-header class="cn-timeline-clip-header relative z-10 flex h-5 cursor-grab items-center truncate px-2 text-xs data-dragging:cursor-grabbing data-disabled:cursor-not-allowed" clip="fill">Fill</audio-ui-timeline-clip-header>
            <audio-ui-timeline-clip-trim-start aria-label="Trim start of Fill" class="cn-timeline-clip-handle absolute inset-y-0 z-10 w-2 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0" clip="fill" edge="start"></audio-ui-timeline-clip-trim-start>
            <audio-ui-timeline-clip-trim-end aria-label="Trim end of Fill" class="cn-timeline-clip-handle absolute inset-y-0 z-10 w-2 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0" clip="fill" edge="end"></audio-ui-timeline-clip-trim-end>
          </audio-ui-timeline-clip>
        </audio-ui-timeline-lane>
        <audio-ui-timeline-lane class="cn-timeline-lane h-16">
          <audio-ui-timeline-playhead class="cn-timeline-playhead pointer-events-none inset-y-0 w-px"></audio-ui-timeline-playhead>
          <audio-ui-timeline-clip aria-label="Bass" class="cn-timeline-clip group/clip isolate inset-y-0 touch-none [--clip-fade-top:1.25rem] after:pointer-events-none after:absolute after:inset-0 after:z-40 after:rounded-[inherit] data-dragging:z-10 data-disabled:cursor-not-allowed" clip="bass" default-value='{"start":6,"length":12,"offset":0,"fadeIn":0,"fadeOut":0}'>
            <audio-ui-timeline-clip-header class="cn-timeline-clip-header relative z-10 flex h-5 cursor-grab items-center truncate px-2 text-xs data-dragging:cursor-grabbing data-disabled:cursor-not-allowed" clip="bass">Bass</audio-ui-timeline-clip-header>
            <audio-ui-timeline-clip-trim-start aria-label="Trim start of Bass" class="cn-timeline-clip-handle absolute inset-y-0 z-10 w-2 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0" clip="bass" edge="start"></audio-ui-timeline-clip-trim-start>
            <audio-ui-timeline-clip-trim-end aria-label="Trim end of Bass" class="cn-timeline-clip-handle absolute inset-y-0 z-10 w-2 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0" clip="bass" edge="end"></audio-ui-timeline-clip-trim-end>
          </audio-ui-timeline-clip>
        </audio-ui-timeline-lane>
      </audio-ui-timeline-viewport>
    </audio-ui-timeline>`;
  return () => {
    element.innerHTML = "";
  };
}
