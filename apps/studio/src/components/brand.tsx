import { Wordmark } from "@audio-ui/brand/wordmark";
import { Link } from "@tanstack/react-router";

/** The Audio UI wordmark with audio.js's animated mark, and the studio's name: a link to the first experiment. */
export function Brand() {
  return (
    <span className="flex px-3">
      <Link
        aria-label="Audio UI studio, home"
        className="flex no-underline"
        draggable={false}
        to="/"
      >
        <Wordmark className="text-foreground text-xl" tag="studio" />
      </Link>
    </span>
  );
}
