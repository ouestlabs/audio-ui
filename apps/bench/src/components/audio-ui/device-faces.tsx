import { type ComponentType, createContext, useContext } from "react";
import type { FaderProps } from "@/components/audio-ui/fader/react";
import type { KnobProps } from "@/components/audio-ui/knob/react";

/** The controls a device panel draws, where a skin has its own. One left out is the element's. */
export interface DeviceFaces {
  Fader?: ComponentType<FaderProps>;
  Knob?: ComponentType<KnobProps>;
}

const DeviceFacesContext = createContext<DeviceFaces>({});

/** Gives every device panel below it other faces: what a skin does. A face keeps its element's props, so no panel changes. */
export const DeviceFacesProvider = DeviceFacesContext.Provider;

export function useDeviceFaces() {
  return useContext(DeviceFacesContext);
}
