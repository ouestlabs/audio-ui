import { afterEach, describe, expect, it } from "bun:test";
import { CompletionContext } from "@codemirror/autocomplete";
import { diagnosticCount } from "@codemirror/lint";
import { EditorState } from "@codemirror/state";
import { runScopeHandlers } from "@codemirror/view";
import {
  createScriptDocument,
  problemsOf,
} from "@/registry/lib/editing/script-document";
import {
  callCompletions,
  changeBetween,
  createScriptEditor,
  fileCompletions,
  type ScriptEditor,
} from "@/registry/lib/editing/script-editor";

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

let opened: { editor: ScriptEditor; parent: HTMLElement } | null = null;
afterEach(() => {
  opened?.editor.destroy();
  opened?.parent.remove();
  opened = null;
});

/** An editor on `script`, in the page. */
function editorOf(
  script: ReturnType<typeof createScriptDocument>,
  options: Omit<
    Parameters<typeof createScriptEditor>[0],
    "document" | "parent"
  > = {}
) {
  const parent = document.createElement("div");
  document.body.appendChild(parent);
  const editor = createScriptEditor({ ...options, document: script, parent });
  opened = { editor, parent };
  return editor;
}

/** Where Mod is Cmd, as CodeMirror tells it. */
const APPLE = /Mac|iP(hone|[oa]d)/;

/** A key pressed with Cmd on a Mac, Ctrl elsewhere, as CodeMirror's Mod reads it. */
const withMod = (key: string) => {
  const mac = APPLE.test(navigator.platform);
  return new KeyboardEvent("keydown", { ctrlKey: !mac, key, metaKey: mac });
};

describe("the code of a script", () => {
  it("is the document's text, each key typed a change of it, one step until typing pauses", () => {
    const script = createScriptDocument({ text: "audio('a.wav')" });
    const editor = editorOf(script);
    editor.view.dispatch({
      changes: { from: 14, insert: ".gain(-3)" },
      userEvent: "input.type",
    });
    expect(script.text()).toBe("audio('a.wav').gain(-3)");
    editor.view.dispatch({
      changes: { from: 23, insert: ".fade(1)" },
      userEvent: "input.type",
    });
    expect(script.get().name).toBe("Typing");
    script.history.undo();
    expect(script.text()).toBe("audio('a.wav')");
    expect(editor.view.state.doc.toString()).toBe("audio('a.wav')");
  });

  it("is written again in place by a change made elsewhere, the caret kept where its line is untouched", () => {
    const script = createScriptDocument({
      text: "audio('a.wav')\n  .gain(-3)",
    });
    const editor = editorOf(script, { at: 3 });
    script.add("fade(1)");
    expect(editor.view.state.doc.toString()).toBe(
      "audio('a.wav')\n  .gain(-3)\n  .fade(1)"
    );
    expect(editor.view.state.selection.main.head).toBe(3);
    expect(changeBetween("abcd", "abXcd")).toStrictEqual({
      from: 2,
      insert: "X",
      to: 2,
    });
  });

  it("steps through the document's history with Cmd or Ctrl and Z, and gives the keys back at Escape", () => {
    const script = createScriptDocument({ text: "audio('a.wav')" });
    script.add("gain(-3)");
    let escaped = 0;
    const editor = editorOf(script, {
      onEscape: () => {
        escaped += 1;
      },
    });
    expect(runScopeHandlers(editor.view, withMod("z"), "editor")).toBe(true);
    expect(editor.view.state.doc.toString()).toBe("audio('a.wav')");
    runScopeHandlers(editor.view, withMod("y"), "editor");
    expect(script.text()).toBe("audio('a.wav')\n  .gain(-3)");
    runScopeHandlers(
      editor.view,
      new KeyboardEvent("keydown", { key: "Escape" }),
      "editor"
    );
    expect(escaped).toBe(1);
    expect(editor.view.contentDOM.getAttribute("aria-label")).toBe("Script");
  });

  it("dims the steps not heard, and hears the sound up to the step at the caret with Cmd or Ctrl and Enter", async () => {
    const script = createScriptDocument({
      text: "audio('a.wav')\n  .gain(-3)\n  .reverse()\n  .fade(1)",
    });
    const editor = editorOf(script, { at: 20 });
    const dimmed = () =>
      [...editor.view.contentDOM.querySelectorAll(".cm-unheard")]
        .map((each) => each.textContent)
        .join("");
    expect(dimmed()).toBe("");
    // The caret in .gain(-3): the steps after it dimmed.
    expect(runScopeHandlers(editor.view, withMod("Enter"), "editor")).toBe(
      true
    );
    expect(script.shown()).toBe(0);
    await tick();
    expect(dimmed()).toBe("  .reverse()  .fade(1)");
    // Shown from elsewhere, the dimmed steps follow.
    script.show(1);
    await tick();
    expect(dimmed()).toBe("  .fade(1)");
    script.show(null);
    await tick();
    expect(dimmed()).toBe("");
  });

  it("marks what is wrong where it stands", async () => {
    const script = createScriptDocument({ text: "audio('a.wav')" });
    const editor = editorOf(script, {
      problems: () => problemsOf(script),
    });
    script.write("audio('a.wav')");
    editor.view.dispatch({
      changes: { from: 14, insert: ".gain(" },
      userEvent: "input.type",
    });
    editor.refresh();
    await tick();
    expect(diagnosticCount(editor.view.state)).toBe(1);
  });
});

describe("what the code offers", () => {
  const calls = () => [
    {
      info: "Takes the lows out",
      name: "highpass",
      params: "freq, order",
      section: "Filter",
    },
    { name: "gain", params: "db", section: "Level" },
    { name: "pluck" },
  ];

  it("offers the calls after a dot, by section, each put in with its parentheses", () => {
    const state = EditorState.create({ doc: "audio('a.wav').hi" });
    const result = callCompletions(calls)(
      new CompletionContext(state, state.doc.length, false)
    );
    expect(result?.from).toBe(15);
    expect(
      result?.options.map(({ detail, label, section }) => [
        label,
        detail,
        typeof section === "object" ? section.name : section,
      ])
    ).toStrictEqual([
      ["highpass", "(freq, order)", "Filter"],
      ["gain", "(db)", "Level"],
      ["pluck", "()", "audio.js"],
    ]);
    const script = createScriptDocument({ text: "audio('a.wav').hi" });
    const editor = editorOf(script);
    const [first] = result?.options ?? [];
    if (first && typeof first.apply === "function") {
      first.apply(editor.view, first, 15, 17);
    }
    expect(script.text()).toBe("audio('a.wav').highpass()");
    expect(editor.view.state.selection.main.head).toBe(24);
    // With the values it cannot do without, selected for the keys to write over.
    script.type("audio('a.wav').hi");
    const valued = callCompletions(() => [{ args: "80", name: "highpass" }])(
      new CompletionContext(editor.view.state, 17, false)
    );
    const [withValues] = valued?.options ?? [];
    if (withValues && typeof withValues.apply === "function") {
      withValues.apply(editor.view, withValues, 15, 17);
    }
    expect(script.text()).toBe("audio('a.wav').highpass(80)");
    const { from, to } = editor.view.state.selection.main;
    expect([from, to]).toStrictEqual([24, 26]);
    // No dot, nothing.
    const plain = EditorState.create({ doc: "audio" });
    expect(
      callCompletions(calls)(new CompletionContext(plain, 5, false))
    ).toBeNull();
  });

  it("offers the files the editor holds inside audio('…')", () => {
    const state = EditorState.create({ doc: "audio('ch" });
    const result = fileCompletions(() => ["chime.wav", "take-1.wav"])(
      new CompletionContext(state, state.doc.length, false)
    );
    expect(result?.from).toBe(7);
    expect(result?.options.map(({ label }) => label)).toStrictEqual([
      "chime.wav",
      "take-1.wav",
    ]);
  });
});

describe("problemsOf", () => {
  it("gives where the reading stops, and why", () => {
    const script = createScriptDocument({ text: "audio('a.wav')" });
    script.type("audio('a.wav').gain(");
    expect(problemsOf(script)).toMatchObject([{ from: 19, to: 20 }]);
  });

  it("gives the steps the engine's error names, none where it names none", () => {
    const script = createScriptDocument({
      text: "audio('a.wav')\n  .gain(-3)\n  .fadeout(1)",
    });
    expect(problemsOf(script, "audio.js has no fadeout().")).toStrictEqual([
      { from: 30, message: "audio.js has no fadeout().", to: 40 },
    ]);
    expect(problemsOf(script, "gain: needs a level")).toMatchObject([
      { from: 18 },
    ]);
    expect(problemsOf(script, "Something else")).toStrictEqual([]);
  });
});
