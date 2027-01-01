// Kept apart from Inner.tsx: it pulls in markdown-it and highlight.js, which only the
// lazily loaded detail pages need.
import { useEffect, useMemo, useRef, type MouseEvent } from "react";
import { useNavigate } from "react-router";
import { renderMarkdown } from "../content/markdown";
import { useStrings } from "../i18n/language";

/**
 * 16–17 · Markdown rendered for reading. Copy buttons copy their block's code and read
 * "Copied" for 2 s; images that fail to load are removed; links inside the site navigate
 * without a full reload.
 */
export function Prose({ source, lang }: { source: string; lang?: string }) {
  const t = useStrings();
  const navigate = useNavigate();
  const ref = useRef<HTMLDivElement>(null);
  const html = useMemo(() => renderMarkdown(source, { copy: t.pages.copy }), [source, t.pages.copy]);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const onError = (event: Event) => {
      const img = event.target;
      if (!(img instanceof HTMLImageElement)) return;
      const parent = img.parentElement;
      img.remove();
      if (parent?.tagName === "P" && !parent.textContent?.trim() && parent.children.length === 0) parent.remove();
    };
    root.addEventListener("error", onError, true);
    return () => root.removeEventListener("error", onError, true);
  }, [html]);

  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const copy = target.closest<HTMLButtonElement>("[data-copy]");
    if (copy) {
      const code = copy.closest(".code-block")?.querySelector("code")?.textContent ?? "";
      void navigator.clipboard?.writeText(code.replace(/\n$/, "")).then(() => {
        copy.dataset.copied = "";
        copy.textContent = t.pages.copied;
        window.setTimeout(() => { delete copy.dataset.copied; copy.textContent = t.pages.copy; }, 2000);
      });
      return;
    }
    const anchor = target.closest("a");
    const href = anchor?.getAttribute("href");
    if (anchor && href?.startsWith("/") && !href.startsWith("//") && !href.startsWith("/api/") && !anchor.target && !event.metaKey && !event.ctrlKey && !event.shiftKey && event.button === 0) {
      event.preventDefault();
      navigate(href);
    }
  };

  return <div className="prose" lang={lang} ref={ref} onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />;
}
