/**
 * The jobs audio.js shares out to threads, as they are made in a Worker: a
 * declip's, each a block or a window of the sound rebuilt. No project installs
 * this file: `bun run engine:worklet` bundles it into `JOBS_WORKER`, the
 * source `lib/engine/sound/threads.ts` starts its workers from.
 */
import { solve } from "@audio/denoise-declip";
import { serve } from "audio/parallel";

serve(() => ({ solve }));
