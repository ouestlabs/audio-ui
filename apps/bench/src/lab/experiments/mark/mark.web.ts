import "@/components/audio-ui/mark/web";
import { looks, type MarkLook } from "@/components/audio-ui/mark/core";

/** The mark as `audio-ui-mark`, which draws again when its look changes. Returns the look's setter and how to take it away. */
export function mountMarkElement(
  into: Element,
  first: MarkLook = looks.audioUi
) {
  const element = document.createElement("audio-ui-mark");
  element.className = "text-[10rem] text-foreground";
  const setLook = (next: MarkLook) => {
    Object.assign(element, { look: next });
  };
  setLook(first);
  into.append(element);
  return { remove: () => element.remove(), setLook };
}
