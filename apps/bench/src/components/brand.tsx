import { Link } from "@tanstack/react-router";
import { looks } from "@/components/audio-ui/mark/core";
import { Mark } from "@/components/audio-ui/mark/react";
import { Button } from "@/components/ui/button";

/** The audio/ui wordmark as the docs draw it, with audio.js's animated mark as its pictogram, and the bench's name: a link to the first experiment. */
export function Brand() {
  return (
    <Button
      className="w-fit shrink-0 ps-2"
      render={
        <Link
          aria-label="audio/ui bench, home"
          className="flex items-center"
          to="/"
        />
      }
      variant="ghost"
    >
      <span
        aria-hidden
        className="flex select-none items-center gap-2 font-[650] font-wordmark text-foreground text-xl leading-none tracking-[-0.05em]"
      >
        <Mark look={looks.audioUi} />
        <span>
          audio
          <span className="font-normal tracking-[-0.02em]">/ui</span>
        </span>
        <span className="ms-1 rounded-md border px-1.5 py-0.5 font-medium font-sans text-muted-foreground text-xs tracking-normal">
          bench
        </span>
      </span>
    </Button>
  );
}
