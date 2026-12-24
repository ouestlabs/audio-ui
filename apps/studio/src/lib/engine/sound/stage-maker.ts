import { startServing } from "./stage-worker";

startServing(() => import("./engine"));
