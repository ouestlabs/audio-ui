/** What a Worker that makes stages starts from where a bundler makes its file (`bundledWorker`, in `sound.ts`). */
import { startServing } from "./stage-worker";

startServing(() => import("./engine"));
