import { describe, expect, it } from "bun:test";
import { checkServer, mount } from "@ui-sdk/core/testing";
import { looks, mark } from ".";

const markup = "<root><still/><canvas/></root>";

describe("the mark primitive", () => {
  it("shows the still mark where there is no WebGL 2, and answers the hand by default", () => {
    const view = mount(mark, {}, markup);
    try {
      expect(view.state.drawn).toBe(false);
      expect(view.state.interactive).toBe(true);
      expect(view.state.look).toBe(looks.flat);
    } finally {
      view.unmount();
    }
  });

  it("takes the look it is given, and can be left to itself", () => {
    const view = mount(
      mark,
      { interactive: false, look: looks.audioUi },
      markup
    );
    try {
      expect(view.state.look).toBe(looks.audioUi);
      expect(view.state.interactive).toBe(false);
    } finally {
      view.unmount();
    }
  });

  it("renders on the server, with the still mark and no canvas to draw", () => {
    checkServer(mark, {}, markup);
  });

  it("has a look of audio.js's own and one of audio/ui's", () => {
    expect(looks.flat).toStrictEqual({
      gradient: "rectangular",
      window: "cosine",
    });
    expect(looks.audioUi.window).toBe("hann");
  });
});
