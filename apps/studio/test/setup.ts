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
// happy-dom has no form-associated custom elements, which ui-sdk's web fields are.
HTMLElement.prototype.attachInternals ??= function attachInternals() {
  return {
    checkValidity: () => true,
    form: null,
    labels: [],
    reportValidity: () => true,
    setFormValue: doNothing,
    setValidity: doNothing,
    validationMessage: "",
    validity: {},
    willValidate: false,
  } as unknown as ElementInternals;
};
document.head.append(
  Object.assign(document.createElement("style"), {
    textContent: "[popover] { display: block !important }",
  })
);

// happy-dom counts a built-in element (button, svg) as not `:defined`, so ui-sdk's web parts wait for its definition, which happy-dom refuses: a browser never asks.
const { whenDefined } = customElements;
customElements.whenDefined = function whenBuiltIn(name: string) {
  return name.includes("-")
    ? whenDefined.call(this, name)
    : Promise.resolve(HTMLElement as CustomElementConstructor);
};

// A browser marks the promise a cancel rejects as handled; happy-dom reports it as an error.
const { cancel } = Animation.prototype;
Animation.prototype.cancel = function cancelHandled(this: Animation) {
  this.finished.catch(() => undefined);
  cancel.call(this);
};

const { cleanup } = await import("@testing-library/react");

afterEach(() => {
  cleanup();
});
