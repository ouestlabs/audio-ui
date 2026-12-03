import { cn } from "cn";

const cx = <State>(
  base: string,
  className?: string | ((state: State) => string | undefined)
) =>
  typeof className === "function"
    ? (state: State) => cn(base, className(state))
    : cn(base, className);

export { cx };
