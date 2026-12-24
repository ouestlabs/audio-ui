import * as React from "react";

const MENUS = ".cn-menu-target, [data-menu-translucent]";

/** Whether the page gained a menu. Read from what was added alone: an editor adds and removes its parts at every frame of a zoom. */
const gainsMenu = (changes: MutationRecord[]) =>
  changes.some(({ addedNodes }) =>
    [...addedNodes].some(
      (node) =>
        node instanceof Element &&
        (node.matches(MENUS) || node.querySelector(MENUS) !== null)
    )
  );

/** Whether a menu does not wear the Menu choice yet. */
function needsMenuColor(
  element: HTMLElement,
  inverted: boolean,
  translucent: boolean
) {
  const { classList } = element;
  return (
    (classList.contains("cn-menu-target") &&
      classList.contains("dark") !== inverted) ||
    classList.contains("cn-menu-translucent") !== translucent
  );
}

/**
 * Applies a Menu choice to one menu. The translucent class is swapped for a
 * data attribute when it is off, so the element stays queryable for the next
 * toggle.
 */
function applyMenuColor(
  element: HTMLElement,
  inverted: boolean,
  translucent: boolean
) {
  if (element.classList.contains("cn-menu-target")) {
    element.classList.toggle("dark", inverted);
  }
  if (translucent) {
    element.classList.add("cn-menu-translucent");
    element.removeAttribute("data-menu-translucent");
  } else if (element.classList.contains("cn-menu-translucent")) {
    element.classList.remove("cn-menu-translucent");
    element.setAttribute("data-menu-translucent", "");
  }
}

/**
 * Applies the customizer's Menu choice to the menus on the page: an inverted
 * menu gets the `dark` class, a translucent one `cn-menu-translucent`. Menus
 * are the `.cn-menu-target` elements, including ones that open later.
 */
export function useMenuColor(menuColor: string | null | undefined) {
  React.useEffect(() => {
    if (!menuColor) {
      return;
    }

    const isInvertedMenu =
      menuColor === "inverted" || menuColor === "inverted-translucent";
    const isTranslucentMenu =
      menuColor === "default-translucent" ||
      menuColor === "inverted-translucent";
    let frameId = 0;

    const updateMenuElements = () => {
      // Only the menus to change: the reflow below lays the whole page out.
      const changing = [
        ...document.querySelectorAll<HTMLElement>(MENUS),
      ].filter((element) =>
        needsMenuColor(element, isInvertedMenu, isTranslucentMenu)
      );

      if (changing.length === 0) {
        return;
      }

      // Disable transitions while toggling classes.
      for (const element of changing) {
        element.style.transition = "none";
      }

      for (const element of changing) {
        applyMenuColor(element, isInvertedMenu, isTranslucentMenu);
      }

      // Force reflow, then re-enable transitions.
      document.body.getBoundingClientRect();
      for (const element of changing) {
        element.style.transition = "";
      }
    };

    const scheduleMenuUpdate = () => {
      if (frameId) {
        return;
      }
      frameId = window.requestAnimationFrame(() => {
        frameId = 0;
        updateMenuElements();
      });
    };

    // Update existing menu elements.
    scheduleMenuUpdate();

    // Watch for new menu elements being added to the DOM.
    const observer = new MutationObserver((changes) => {
      if (gainsMenu(changes)) {
        scheduleMenuUpdate();
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      observer.disconnect();
      if (frameId) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [menuColor]);
}
