import { afterEach } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

// happy-dom has no form-associated custom elements, which ui-sdk's web fields are.
HTMLElement.prototype.attachInternals ??= function attachInternals() {
  return {
    checkValidity: () => true,
    form: null,
    labels: [],
    reportValidity: () => true,
    setFormValue: () => undefined,
    setValidity: () => undefined,
    validationMessage: "",
    validity: {},
    willValidate: false,
  } as unknown as ElementInternals;
};

const { cleanup } = await import("@testing-library/react");

afterEach(() => {
  cleanup();
});
