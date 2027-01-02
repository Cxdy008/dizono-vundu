import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { HighlightStyle, syntaxHighlighting, syntaxTree } from "@codemirror/language";
import { languages } from "@codemirror/language-data";
import { EditorSelection, EditorState, RangeSetBuilder, type Extension } from "@codemirror/state";
import { Decoration, EditorView, keymap, placeholder as placeholderExt, ViewPlugin, WidgetType, type DecorationSet, type ViewUpdate } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

/*
 * 31 · Markdown editor with live preview, like Obsidian's: every line shows formatted in the
 * post's own type, and only the line (or code block) holding the cursor shows its Markdown
 * marks, muted. Built on CodeMirror 6; class names come from components.css (.md-*).
 */

const hidden = Decoration.replace({});
const mark = Decoration.mark({ class: "md-mark" });
const line = (cls: string) => Decoration.line({ class: cls });

class ImageWidget extends WidgetType {
  readonly src: string;
  readonly alt: string;
  constructor(src: string, alt: string) { super(); this.src = src; this.alt = alt; }
  eq(other: ImageWidget) { return other.src === this.src && other.alt === this.alt; }
  toDOM() {
    if (this.src.startsWith("a-enviar")) {
      const box = document.createElement("span");
      box.className = "md-img is-uploading";
      box.textContent = "A enviar imagem…";
      return box;
    }
    const img = document.createElement("img");
    img.className = "md-img";
    img.src = this.src;
    img.alt = this.alt;
    return img;
  }
  ignoreEvent() { return false; }
}

/** Which lines hold a cursor, and which fenced blocks (by their start) contain one. */
function activeRanges(view: EditorView) {
  const lines = new Set<number>();
  // Away from the editor everything shows formatted, like reading the post.
  if (!view.hasFocus) return lines;
  for (const range of view.state.selection.ranges) {
    const from = view.state.doc.lineAt(range.from).number, to = view.state.doc.lineAt(range.to).number;
    for (let n = from; n <= to; n++) lines.add(n);
  }
  return lines;
}

function build(view: EditorView): DecorationSet {
  const { state } = view;
  const doc = state.doc;
  const active = activeRanges(view);
  const isActive = (from: number, to: number) => {
    const a = doc.lineAt(from).number, b = doc.lineAt(to).number;
    for (let n = a; n <= b; n++) if (active.has(n)) return true;
    return false;
  };
  // Collected unsorted, then sorted: line decorations must come before marks at the same position.
  const found: { from: number; to: number; deco: Decoration; line?: boolean }[] = [];
  const addLine = (pos: number, cls: string) => found.push({ from: pos, to: pos, deco: line(cls), line: true });

  {
    const { from, to } = view.viewport;
    syntaxTree(state).iterate({
      from, to,
      enter: (node) => {
        const name = node.name;
        if (/^ATXHeading[1-6]$/.test(name)) {
          const level = Number(name.slice(-1));
          const l = doc.lineAt(node.from);
          addLine(l.from, `${level <= 2 ? "md-h2" : "md-h3"} md-block-start`);
          return;
        }
        if (name === "HeaderMark" || name === "EmphasisMark" || name === "CodeMark" && node.node.parent?.name === "InlineCode" || name === "LinkMark" || name === "URL" && node.node.parent?.name === "Link" || name === "QuoteMark") {
          const lineActive = isActive(node.from, node.to);
          // "## " hides with its trailing space.
          let end = node.to;
          if ((name === "HeaderMark" || name === "QuoteMark") && doc.sliceString(end, end + 1) === " ") end++;
          if (node.from < end) found.push({ from: node.from, to: end, deco: lineActive ? mark : hidden });
          return;
        }
        if (name === "StrongEmphasis") found.push({ from: node.from, to: node.to, deco: Decoration.mark({ class: "md-strong" }) });
        else if (name === "Emphasis") found.push({ from: node.from, to: node.to, deco: Decoration.mark({ class: "md-em" }) });
        else if (name === "InlineCode") found.push({ from: node.from, to: node.to, deco: Decoration.mark({ class: "md-code" }) });
        else if (name === "Link") found.push({ from: node.from, to: node.to, deco: Decoration.mark({ class: "md-link" }) });
        else if (name === "Blockquote") {
          for (let pos = node.from; pos <= node.to;) { const l = doc.lineAt(pos); addLine(l.from, "md-quote"); pos = l.to + 1; }
        } else if (name === "ListItem") {
          addLine(doc.lineAt(node.from).from, "md-li");
        } else if (name === "ListMark") {
          if (!isActive(node.from, node.to)) {
            // "- " becomes a bullet (or the number, for ordered lists) in the list's indent.
            let end = node.to;
            if (doc.sliceString(end, end + 1) === " ") end++;
            const text = doc.sliceString(node.from, node.to);
            found.push({ from: node.from, to: end, deco: Decoration.replace({ widget: new Bullet(/^\d/.test(text) ? text : "•") }) });
          } else found.push({ from: node.from, to: node.to, deco: mark });
        } else if (name === "Image") {
          const text = doc.sliceString(node.from, node.to);
          const match = /^!\[([^\]]*)\]\(([^)\s]*)/.exec(text);
          if (match && !isActive(node.from, node.to)) {
            found.push({ from: node.from, to: node.to, deco: Decoration.replace({ widget: new ImageWidget(match[2], match[1]) }) });
          } else found.push({ from: node.from, to: node.to, deco: mark });
          return false;
        } else if (name === "FencedCode") {
          const first = doc.lineAt(node.from), last = doc.lineAt(node.to);
          const blockActive = isActive(node.from, node.to);
          for (let n = first.number; n <= last.number; n++) {
            const l = doc.line(n);
            const fence = (n === first.number) || (n === last.number && /^\s*(```|~~~)/.test(l.text));
            addLine(l.from, ["md-code-line", n === first.number && "md-code-first", n === last.number && "md-code-last", fence && "md-fence-line", blockActive && "is-active-block"].filter(Boolean).join(" "));
          }
          const info = /^\s*(?:```|~~~)\s*(\S+)/.exec(first.text)?.[1];
          if (info && !blockActive) found.push({ from: first.to, to: first.to, deco: Decoration.widget({ widget: new LangLabel(info), side: 1 }) });
          return false;
        }
      },
    });
  }
  for (const n of active) if (n <= doc.lines) addLine(doc.line(n).from, "is-active");

  found.sort((a, b) => a.from - b.from || (a.line === b.line ? a.to - b.to : a.line ? -1 : 1));
  const builder = new RangeSetBuilder<Decoration>();
  // Merge line classes that land on the same line start (CodeMirror allows one line deco per add).
  let lastLineFrom = -1, lineClasses: string[] = [];
  const flushLine = () => { if (lastLineFrom >= 0) builder.add(lastLineFrom, lastLineFrom, line(lineClasses.join(" "))); lastLineFrom = -1; lineClasses = []; };
  for (const item of found) {
    if (item.line) {
      if (item.from !== lastLineFrom) { flushLine(); lastLineFrom = item.from; }
      lineClasses.push((item.deco.spec as { class: string }).class);
      continue;
    }
    if (lastLineFrom >= 0 && item.from >= lastLineFrom) flushLine();
    try { builder.add(item.from, item.to, item.deco); } catch { /* overlapping replace ranges: skip */ }
  }
  flushLine();
  return builder.finish();
}

class Bullet extends WidgetType {
  readonly text: string;
  constructor(text: string) { super(); this.text = text; }
  eq(other: Bullet) { return other.text === this.text; }
  toDOM() { const span = document.createElement("span"); span.className = "md-bullet"; span.textContent = this.text; return span; }
}

class LangLabel extends WidgetType {
  readonly lang: string;
  constructor(lang: string) { super(); this.lang = lang; }
  eq(other: LangLabel) { return other.lang === this.lang; }
  toDOM() { const span = document.createElement("span"); span.className = "md-block__lang"; span.textContent = this.lang; return span; }
}

const livePreview = ViewPlugin.fromClass(class {
  decorations: DecorationSet;
  constructor(view: EditorView) { this.decorations = build(view); }
  update(update: ViewUpdate) {
    if (update.docChanged || update.selectionSet || update.focusChanged || update.viewportChanged || syntaxTree(update.startState) !== syntaxTree(update.state)) {
      this.decorations = build(update.view);
    }
  }
}, { decorations: (plugin) => plugin.decorations });

// Code colours: the same roles as the site's highlight.js theme (tokens in components.css).
const codeColours = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.modifier], class: "hljs-keyword" },
  { tag: [tags.string, tags.special(tags.string)], class: "hljs-string" },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], class: "hljs-comment" },
  { tag: [tags.number, tags.bool, tags.null], class: "hljs-number" },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], class: "hljs-title" },
  { tag: [tags.typeName, tags.className], class: "hljs-type" },
]);

export type MarkdownEditorHandle = { insertImage: (file: File) => void; focus: () => void };

type Props = {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  invalid?: boolean;
  /** Upload an image and return its URL; the editor shows a placeholder meanwhile. */
  onUpload: (file: File) => Promise<string>;
  onUploadError: (message: string) => void;
};

export const MarkdownEditor = forwardRef<MarkdownEditorHandle, Props>(function MarkdownEditor(
  { value, onChange, placeholder, label, invalid, onUpload, onUploadError }, ref,
) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const latest = useRef({ onChange, onUpload, onUploadError });
  useEffect(() => { latest.current = { onChange, onUpload, onUploadError }; });

  const insertImage = (file: File) => {
    const v = view.current;
    if (!v) return;
    const token = `a-enviar-${Math.random().toString(36).slice(2, 8)}`;
    const { from } = v.state.selection.main;
    const lineAt = v.state.doc.lineAt(from);
    const before = lineAt.length ? "\n\n" : "";
    const text = `${before}![](${token})\n`;
    v.dispatch({ changes: { from: lineAt.to, insert: text }, selection: EditorSelection.cursor(lineAt.to + text.length) });
    const replaceToken = (insert: string) => {
      const current = view.current;
      if (!current) return;
      const at = current.state.doc.toString().indexOf(`![](${token})`);
      if (at >= 0) current.dispatch({ changes: { from: at, to: at + token.length + 5, insert } });
    };
    latest.current.onUpload(file).then(
      (url) => replaceToken(`![](${url})`),
      (error: Error) => { replaceToken(""); latest.current.onUploadError(error.message); },
    );
  };

  useImperativeHandle(ref, () => ({ insertImage, focus: () => view.current?.focus() }));

  useEffect(() => {
    const extensions: Extension[] = [
      history(),
      keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
      markdown({ base: markdownLanguage, codeLanguages: languages }),
      syntaxHighlighting(codeColours),
      livePreview,
      EditorView.lineWrapping,
      placeholderExt(placeholder),
      EditorView.contentAttributes.of({ "aria-label": label, "aria-multiline": "true" }),
      EditorView.updateListener.of((update) => { if (update.docChanged) latest.current.onChange(update.state.doc.toString()); }),
      EditorView.domEventHandlers({
        paste: (event) => {
          const file = [...(event.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
          if (!file) return false;
          event.preventDefault(); insertImage(file); return true;
        },
        drop: (event) => {
          const file = [...(event.dataTransfer?.files ?? [])].find((f) => f.type.startsWith("image/"));
          if (!file) return false;
          event.preventDefault(); insertImage(file); return true;
        },
      }),
    ];
    const v = new EditorView({ state: EditorState.create({ doc: value, extensions }), parent: host.current! });
    view.current = v;
    return () => { v.destroy(); view.current = null; };
    // The editor is created once; later `value` changes from outside go through the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A value set from outside (a generated translation, a reload) replaces the document.
  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== value) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
  }, [value]);

  return <div className="md-editor" aria-invalid={invalid || undefined} ref={host} onClick={(e) => { if (e.target === host.current) view.current?.focus(); }} />;
});
