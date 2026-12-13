import {
  autocompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
  completionKeymap,
} from "@codemirror/autocomplete";
import { defaultKeymap } from "@codemirror/commands";
import { javascript } from "@codemirror/lang-javascript";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { forceLinting, linter } from "@codemirror/lint";
import { EditorState, Prec, StateEffect } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  keymap,
  MatchDecorator,
  tooltips,
  ViewPlugin,
  type ViewUpdate,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";
import type { SoundStep } from "@/engine/sound";
import type {
  ScriptDocument,
  ScriptProblem,
} from "@/registry/lib/editing/script-document";

/** A call the code offers after a dot: the name a script writes it by, its settings, what it does, and the section it is listed in. */
export interface ScriptCall {
  /** What is put in between its parentheses, selected for the keys to write over: the values it cannot do without. */
  args?: string;
  /** What it does, in a sentence. */
  info?: string;
  /** The name a script writes it by: `highpass`. */
  name: string;
  /** Its settings, as its parentheses take them: `freq, order`. */
  params?: string;
  /** The section it is listed in: its kind, `Filter`; none for the last. */
  section?: string;
}

/** The colours of the code, by the classes TanStack Highlight writes (`th-keyword`): the editor is drawn as the highlighted text it takes the place of. */
const COLOURS = HighlightStyle.define([
  {
    class: "th-token th-keyword",
    tag: [
      tags.keyword,
      tags.definitionKeyword,
      tags.modifier,
      tags.controlKeyword,
    ],
  },
  { class: "th-token th-function", tag: tags.function(tags.variableName) },
  {
    class: "th-token th-property",
    tag: [
      tags.propertyName,
      tags.function(tags.propertyName),
      tags.definition(tags.propertyName),
    ],
  },
  {
    class: "th-token th-string",
    tag: [tags.string, tags.special(tags.string)],
  },
  { class: "th-token th-number", tag: tags.number },
  { class: "th-token th-literal", tag: [tags.bool, tags.null] },
  {
    class: "th-token th-comment",
    tag: [tags.comment, tags.lineComment, tags.blockComment],
  },
]);

/** `Infinity`, a name to the parser, a literal to the highlighted text. */
const INFINITY = new MatchDecorator({
  decoration: Decoration.mark({ class: "th-token th-literal" }),
  regexp: /\bInfinity\b/g,
});
const infinity = ViewPlugin.define(
  (view) => ({
    decorations: INFINITY.createDeco(view),
    update(update: ViewUpdate) {
      this.decorations = INFINITY.updateDeco(update, this.decorations);
    },
  }),
  { decorations: (plugin) => plugin.decorations }
);

/** The steps the sound is not heard with, after the step shown: dimmed. */
const UNHEARD = Decoration.mark({ class: "cm-unheard" });
/** The step shown moved, the text the same: what is dimmed is drawn again. */
const SHOWN_MOVED = StateEffect.define<null>();

/** Where a step stands in the text: its comment, for one turned off. */
const ownOf = (step: SoundStep) => step.comment ?? step.place;

/** The editor as the text it takes the place of: no frame, padding or font of its own, the page's colours for its caret, selection and lists. */
const look = EditorView.theme({
  "&": {
    backgroundColor: "transparent",
    color: "inherit",
    fontSize: "inherit",
  },
  "&.cm-focused": { outline: "none" },
  ".cm-content": { caretColor: "currentColor", padding: "0" },
  ".cm-line": { padding: "0" },
  ".cm-scroller": {
    fontFamily: "inherit",
    lineHeight: "inherit",
    overflow: "visible",
  },
  "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection":
    {
      backgroundColor:
        "color-mix(in oklab, var(--ring, #3b82f6) 30%, transparent)",
    },
  ".cm-tooltip": {
    backgroundColor: "var(--popover, Canvas)",
    border: "1px solid var(--border, GrayText)",
    borderRadius: "var(--radius, 0.5rem)",
    color: "var(--popover-foreground, CanvasText)",
    overflow: "hidden",
  },
  ".cm-tooltip-autocomplete ul li[aria-selected]": {
    backgroundColor: "var(--accent, Highlight)",
    color: "var(--accent-foreground, HighlightText)",
  },
  ".cm-completionDetail": { fontStyle: "normal", opacity: "0.7" },
  ".cm-completionSection": {
    color: "var(--muted-foreground, GrayText)",
    fontFamily: "inherit",
  },
  ".cm-unheard": { opacity: "0.45" },
});

/** The one change that turns `from` into `to`: what stands between what they share at their start and at their end. */
export function changeBetween(from: string, to: string) {
  const most = Math.min(from.length, to.length);
  let start = 0;
  while (start < most && from[start] === to[start]) {
    start += 1;
  }
  let end = 0;
  while (end < most - start && from.at(-(1 + end)) === to.at(-(1 + end))) {
    end += 1;
  }
  return {
    from: start,
    insert: to.slice(start, to.length - end),
    to: from.length - end,
  };
}

/** A word after a dot, or the dot alone: what a call's name completes from. */
const AFTER_DOT = /\.[A-Za-z]\w*$|\.$/;
/** The rest of a word, for which the calls offered still hold. */
const WORD = /^\w*$/;
/** What is written inside `audio('…')` so far. */
const IN_AUDIO = /audio\(\s*['"][^'"]*$/;
/** The rest of a name inside quotes, for which the files offered still hold. */
const IN_QUOTES = /^[^'"]*$/;

/** A call's name put in with its parentheses and `args` between them, selected; with none, the caret between them. */
const withParentheses =
  (args = "") =>
  (view: EditorView, completion: Completion, from: number, to: number) => {
    const open = from + completion.label.length + 1;
    view.dispatch({
      changes: { from, insert: `${completion.label}(${args})`, to },
      selection: { anchor: open, head: open + args.length },
      userEvent: "input.complete",
    });
  };

/** What a word after a dot completes to: `calls`, each in its section, the sections in the order they first come, those of none last. */
export function callCompletions(
  calls: () => readonly ScriptCall[]
): (context: CompletionContext) => CompletionResult | null {
  return (context: CompletionContext): CompletionResult | null => {
    const typed = context.matchBefore(AFTER_DOT);
    if (!typed) {
      return null;
    }
    const listed = calls();
    const sections = [
      ...new Set(listed.flatMap(({ section }) => (section ? [section] : []))),
    ];
    return {
      from: typed.from + 1,
      options: listed.map(
        ({ args, info, name, params, section }): Completion => ({
          apply: withParentheses(args),
          detail: params ? `(${params})` : "()",
          info,
          label: name,
          section: section
            ? { name: section, rank: sections.indexOf(section) }
            : { name: "audio.js", rank: sections.length },
          type: "method",
        })
      ),
      validFor: WORD,
    };
  };
}

/** What the text inside `audio('…')` completes to: the names of the files the editor holds. */
export function fileCompletions(
  files: () => readonly string[]
): (context: CompletionContext) => CompletionResult | null {
  return (context: CompletionContext): CompletionResult | null => {
    const typed = context.matchBefore(IN_AUDIO);
    if (!typed) {
      return null;
    }
    const quote = Math.max(
      typed.text.lastIndexOf("'"),
      typed.text.lastIndexOf('"')
    );
    return {
      from: typed.from + quote + 1,
      options: files().map((name) => ({ label: name, type: "constant" })),
      validFor: IN_QUOTES,
    };
  };
}

export interface ScriptEditor {
  destroy: () => void;
  /** Puts the keys in the code, the caret at `at` where it is given. */
  focus: (at?: number) => void;
  /** Marks the problems again, as `problems` gives them now: after the script was made. */
  refresh: () => void;
  readonly view: EditorView;
}

/**
 * A script's code to type in, CodeMirror's, its text a `ScriptDocument`'s:
 * each key typed is the document's (`type`, one step until typing pauses),
 * and a change made elsewhere rewrites the text in place, the caret kept
 * where its line is untouched. Undo and redo (Cmd or Ctrl and Z) step
 * through the document's history; Escape gives the keys back. After a dot
 * it offers `calls`, by section, a call put in with its parentheses; inside
 * `audio('…')`, the names of `files`. The problems `problems` gives are
 * marked where they stand. It is drawn with the classes the highlighted text
 * has, with no font, padding or frame of its own, so it takes that text's
 * place without anything moving.
 */
export function createScriptEditor({
  at = 0,
  calls = () => [],
  document,
  files = () => [],
  label = "Script",
  onEscape,
  parent,
  problems = () => [],
}: {
  /** Where the caret starts. */
  at?: number;
  /** The calls a dot offers. */
  calls?: () => readonly ScriptCall[];
  document: ScriptDocument;
  /** The files a script may open, by the names it opens them by. */
  files?: () => readonly string[];
  /** What the code is called, for those who hear the page. */
  label?: string;
  /** Escape was pressed: the keys go elsewhere. */
  onEscape?: () => void;
  /** Where it is drawn. */
  parent: HTMLElement;
  /** What is wrong with the script, where it stands. */
  problems?: () => readonly ScriptProblem[];
}): ScriptEditor {
  let applying = false;
  let gone = false;
  const start = document.text();
  /** The steps not heard, dimmed where the document says they stand. */
  const unheardIn = (state: EditorState) => {
    const place = document.unheard();
    const to = Math.min(place?.to ?? 0, state.doc.length);
    return place && place.from < to
      ? Decoration.set([UNHEARD.range(place.from, to)])
      : Decoration.none;
  };
  const dimmed = ViewPlugin.define(
    (editor) => ({
      decorations: unheardIn(editor.state),
      update(update: ViewUpdate) {
        if (
          update.docChanged ||
          update.transactions.some((each) =>
            each.effects.some((effect) => effect.is(SHOWN_MOVED))
          )
        ) {
          this.decorations = unheardIn(update.state);
        }
      },
    }),
    { decorations: (plugin) => plugin.decorations }
  );
  /** Hears the sound up to the step at the caret, its last all of it: one within the caret's line where none holds it. */
  const hearToCaret = (editor: EditorView) => {
    const caret = editor.state.selection.main.head;
    const line = editor.state.doc.lineAt(caret);
    const steps = document.steps();
    const holding = steps.findIndex(
      (step) => ownOf(step).from <= caret && caret <= ownOf(step).to
    );
    const index =
      holding >= 0
        ? holding
        : steps.findIndex(
            (step) => ownOf(step).from <= line.to && ownOf(step).to >= line.from
          );
    if (index < 0) {
      return false;
    }
    document.show(index, { source: "keyboard" });
    return true;
  };
  const history = (move: () => boolean) => () => {
    move();
    return true;
  };
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc: start,
      extensions: [
        javascript(),
        syntaxHighlighting(COLOURS),
        infinity,
        dimmed,
        look,
        EditorView.contentAttributes.of({ "aria-label": label }),
        // Over the page, where a frame that clips would cut them.
        tooltips({ parent: parent.ownerDocument.body }),
        autocompletion({
          icons: false,
          override: [callCompletions(calls), fileCompletions(files)],
        }),
        linter(
          () =>
            problems().map((problem) => ({ ...problem, severity: "error" })),
          { delay: 300 }
        ),
        Prec.highest(
          keymap.of([
            {
              key: "Mod-z",
              run: history(() => document.history.undo("keyboard")),
            },
            {
              key: "Mod-Shift-z",
              run: history(() => document.history.redo("keyboard")),
            },
            {
              key: "Mod-y",
              run: history(() => document.history.redo("keyboard")),
            },
          ])
        ),
        keymap.of([
          ...completionKeymap,
          {
            // The sound heard up to the step at the caret, as the marker along the steps does.
            key: "Mod-Enter",
            run: hearToCaret,
          },
          {
            key: "Escape",
            run: () => {
              onEscape?.();
              return onEscape !== undefined;
            },
          },
          ...defaultKeymap,
        ]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !applying) {
            document.type(update.state.doc.toString(), {
              source: "keyboard",
            });
          }
        }),
      ],
      selection: { anchor: Math.min(at, start.length) },
    }),
  });
  let unheard = JSON.stringify(document.unheard());
  const stop = document.subscribe(() => {
    const now = view.state.doc.toString();
    const text = document.text();
    if (now !== text) {
      applying = true;
      try {
        view.dispatch({ changes: changeBetween(now, text) });
      } finally {
        applying = false;
      }
    }
    // The step shown moved: what is dimmed is drawn again, after the update the change may have come from.
    const next = JSON.stringify(document.unheard());
    if (next !== unheard) {
      unheard = next;
      queueMicrotask(() => {
        if (!gone) {
          view.dispatch({ effects: SHOWN_MOVED.of(null) });
        }
      });
    }
  });
  return {
    destroy: () => {
      gone = true;
      stop();
      view.destroy();
    },
    focus: (place) => {
      if (place !== undefined) {
        view.dispatch({
          selection: { anchor: Math.min(place, view.state.doc.length) },
        });
      }
      view.focus();
    },
    refresh: () => forceLinting(view),
    view,
  };
}
