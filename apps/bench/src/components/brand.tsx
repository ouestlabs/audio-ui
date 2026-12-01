import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

/** The audio/ui mark and the bench's name, as the lab and the DAW draw theirs: a link to the first experiment. */
export function Brand() {
  return (
    <Button
      className="w-fit shrink-0 ps-2"
      nativeButton={false}
      render={
        <Link
          aria-label="audio/ui bench, home"
          className="flex items-center"
          to="/"
        />
      }
      variant="ghost"
    >
      <span aria-hidden className="flex select-none items-center gap-1">
        <svg
          aria-hidden="true"
          className="pointer-events-none size-5 text-foreground"
          fill="currentColor"
          viewBox="0 0 24 24"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M13.799 11.884L18.243 4.188A10 10 0 1 1 15.645 2.688L11.201 10.384Z" />
        </svg>
        <span className="mt-[-2.3px] font-medium font-serif text-xl leading-snug">
          audio/ui
        </span>
        <span className="ms-1 rounded-md border px-1.5 py-0.5 text-muted-foreground text-xs">
          bench
        </span>
      </span>
    </Button>
  );
}
