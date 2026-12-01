import { afterEach } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();

declare global {
  var __UI_SDK_STRICT__: boolean | undefined;
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
// Development warnings of ui-sdk fail the test.
globalThis.__UI_SDK_STRICT__ = true;

// What ui-sdk calls that a DOM without layout has no use for.
const doNothing = () => undefined;
const noRects = Object.assign([] as DOMRect[], { item: () => null });
HTMLElement.prototype.showPopover = doNothing;
HTMLElement.prototype.hidePopover = doNothing;
Element.prototype.getAnimations = () => [];
Element.prototype.scrollIntoView = doNothing;
Element.prototype.checkVisibility = () => true;
Element.prototype.getClientRects = () => noRects;
document.elementFromPoint = () => null;
document.elementsFromPoint = () => [];
globalThis.ResizeObserver ??= class {
  disconnect = doNothing;
  observe = doNothing;
  unobserve = doNothing;
};
document.head.append(
  Object.assign(document.createElement("style"), {
    textContent: "[popover] { display: block !important }",
  })
);

const { cleanup } = await import("@testing-library/react");

afterEach(() => {
  cleanup();
});
