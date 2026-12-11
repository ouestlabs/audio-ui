import { Icons } from "@/components/site/icons";

/** What a preview header names: this library, with its logo. */
export function BuiltOn() {
  return (
    <>
      <Icons.audioUi aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="truncate">Audio UI</span>
    </>
  );
}
