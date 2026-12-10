import { createLocalStorage, createPreference } from "@ui-sdk/core";

const sidebar = <Name extends "navigation" | "customizer">(name: Name) =>
  createPreference({
    attribute: `data-${name}`,
    defaultValue: "open",
    global: true,
    storage: createLocalStorage(`site-${name}`),
    values: ["open", "closed"],
  });

/** Whether the navigation sidebar is open, kept in the browser and put on the page as `data-navigation`: one left shut is drawn shut from the first paint. */
export const navigation = sidebar("navigation");

/** Whether the customizer's sidebar is open, as `data-customizer`. */
export const customizer = sidebar("customizer");

/**
 * Runs before the preferences' script: a sidebar the reader shut before the
 * site kept them with ui-sdk (in `components-layout` and the customizer's
 * `config`) stays shut, once, and the old note goes.
 */
export const SIDEBARS_MIGRATION_SCRIPT = `(function(){try{var s=localStorage;var l=JSON.parse(s.getItem("components-layout")||"null");if(l&&l.sidebarOpen===false&&s.getItem("site-navigation")===null)s.setItem("site-navigation","closed");s.removeItem("components-layout");s.removeItem("site-columns");var c=JSON.parse(s.getItem("config")||"null");if(c&&"customizerOpen" in c){if(c.customizerOpen===false&&s.getItem("site-customizer")===null)s.setItem("site-customizer","closed");delete c.customizerOpen;s.setItem("config",JSON.stringify(c))}}catch(e){}})();`;
