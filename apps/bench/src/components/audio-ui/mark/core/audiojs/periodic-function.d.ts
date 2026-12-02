declare module "periodic-function" {
  /** A signal in turns: one period over t from 0 to 1. */
  type Signal = (t: number) => number;
  export const sine: Signal;
  export const triangle: Signal;
  export const square: Signal;
  export const sawtooth: Signal;
  export const clausen: Signal;
  export const noise: Signal;
}
