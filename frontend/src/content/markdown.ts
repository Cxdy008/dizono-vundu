// Markdown → HTML for posts and project write-ups (components.css › .prose, .code-block).
// Shared by the app and the design boards' generator, so the guide shows what ships.
// Raw HTML in the source is escaped (html: false): content is written by the owner,
// but nothing in a post should be able to run script on the site.
import MarkdownIt from "markdown-it";
import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import css from "highlight.js/lib/languages/css";
import diff from "highlight.js/lib/languages/diff";
import go from "highlight.js/lib/languages/go";
import java from "highlight.js/lib/languages/java";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import kotlin from "highlight.js/lib/languages/kotlin";
import python from "highlight.js/lib/languages/python";
import sql from "highlight.js/lib/languages/sql";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import yaml from "highlight.js/lib/languages/yaml";

const languages = { bash, css, diff, go, java, javascript, json, kotlin, python, sql, typescript, xml, yaml };
for (const [name, language] of Object.entries(languages)) hljs.registerLanguage(name, language);
hljs.registerAliases(["sh", "shell", "zsh"], { languageName: "bash" });
hljs.registerAliases(["ts", "tsx"], { languageName: "typescript" });
hljs.registerAliases(["js", "jsx"], { languageName: "javascript" });
hljs.registerAliases(["html", "svg"], { languageName: "xml" });
hljs.registerAliases(["yml"], { languageName: "yaml" });
hljs.registerAliases(["py"], { languageName: "python" });
hljs.registerAliases(["kt"], { languageName: "kotlin" });
hljs.registerAliases(["postgres", "psql"], { languageName: "sql" });

const md = new MarkdownIt({ html: false, linkify: true, typographer: true });

// Links leaving the site open in a new tab; images load lazily (default image rule keeps the alt text).
const defaultLink = md.renderer.rules.link_open ?? ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));
md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  if (/^https?:\/\//.test(String(tokens[idx].attrGet("href") ?? ""))) {
    tokens[idx].attrSet("target", "_blank");
    tokens[idx].attrSet("rel", "noopener noreferrer");
  }
  return defaultLink(tokens, idx, options, env, self);
};
const defaultImage = md.renderer.rules.image!;
md.renderer.rules.image = (tokens, idx, options, env, self) => {
  tokens[idx].attrSet("loading", "lazy");
  return defaultImage(tokens, idx, options, env, self);
};

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Labels the Copy button is rendered with; the app swaps them per language. */
export type CodeLabels = { copy: string };

export function renderMarkdown(source: string, labels: CodeLabels = { copy: "Copy" }): string {
  md.renderer.rules.fence = (tokens, idx) => {
    const token = tokens[idx];
    const lang = token.info.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
    const known = lang && hljs.getLanguage(lang);
    const code = known ? hljs.highlight(token.content, { language: lang, ignoreIllegals: true }).value : escape(token.content);
    const label = known ? hljs.getLanguage(lang)!.name ?? lang : lang || "text";
    return `<div class="code-block"><div class="code-block__head"><span class="meta">${escape(label.toLowerCase())}</span>` +
      `<button type="button" class="copy-btn" data-copy>${escape(labels.copy)}</button></div>` +
      `<pre><code${known ? ` class="hljs language-${escape(lang)}"` : ""}>${code}</code></pre></div>\n`;
  };
  return md.render(source);
}
