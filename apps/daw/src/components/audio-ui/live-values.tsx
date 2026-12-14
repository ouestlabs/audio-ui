import { createContext, use, useSyncExternalStore } from "react";
import type { ParameterValue } from "@/lib/engine/device";

/** What moves a device's parameters besides its state, such as its automation as it plays: read by each control that draws one, so only that control draws again. */
export interface LiveValues {
  /** What a parameter of the device is at now; none for one that nothing moves. */
  get: (parameter: string) => ParameterValue | undefined;
  subscribe: (listener: () => void) => () => void;
}

const LiveValuesContext = createContext<LiveValues | undefined>(undefined);

/** Gives the controls of the device panel below it live values over those of its state. */
export const LiveValuesProvider = LiveValuesContext.Provider;

const never = () => () => undefined;
const nothing = () => undefined;

/** The live value of a parameter of the device drawn, if something moves it. */
export function useLiveValue(parameter: string): ParameterValue | undefined {
  const live = use(LiveValuesContext);
  return useSyncExternalStore(
    live?.subscribe ?? never,
    live ? () => live.get(parameter) : nothing,
    nothing
  );
}