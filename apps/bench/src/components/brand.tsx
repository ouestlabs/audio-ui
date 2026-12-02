import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

/** The audio/ui wordmark as the docs draw it, and the bench's name: a link to the first experiment. */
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
        <svg
          aria-hidden="true"
          className="pointer-events-none size-[0.9em]"
          fill="currentColor"
          viewBox="0 0 24 24"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M13.799 11.884L18.243 4.188A10 10 0 1 1 15.645 2.688L11.201 10.384Z" />
        </svg>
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
