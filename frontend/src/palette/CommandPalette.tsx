import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router";
import { links } from "../content/site";
import { formatDate, localePath, switchLanguagePath, useLang, useStrings } from "../i18n/language";
import type { PaletteContent } from "./PaletteProvider";
import { search, type PaletteItem, type ResultItem, type Segment } from "./search";

type Props = { content: PaletteContent; onRetry: () => void; onClose: () => void; closing: boolean; onClosed: () => void };

const Parts = ({ parts }: { parts: Segment[] }) => (
  <>{parts.map((part, i) => (part.match ? <mark key={i}>{part.text}</mark> : <span key={i}>{part.text}</span>))}</>
);

/**
 * The ⌘K dialog near the top centre over the frosted page. Focus stays in the input;
 * ↑↓ move the selection (aria-activedescendant), ↵ opens, esc or a click outside closes.
 * Hover only tints a row; it never moves the selection.
 */
export function CommandPalette({ content, onRetry, onClose, closing, onClosed }: Props) {
  const t = useStrings();
  const lang = useLang();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const g = t.palette.groups, m = t.palette.meta;

  // Pages, contact links and the other language: always available, even offline.
  const fixed = useMemo<PaletteItem[]>(() => {
    const other = lang === "en" ? "pt" : "en";
    return [
      { id: "page-projects", group: g.goTo, label: t.nav.projects, meta: m.page, action: { kind: "route", to: localePath(lang, "/projects") } },
      { id: "page-writing", group: g.goTo, label: t.nav.writing, meta: m.page, action: { kind: "route", to: localePath(lang, "/writing") } },
      { id: "page-home", group: g.goTo, label: t.nav.home, meta: m.page, action: { kind: "route", to: localePath(lang, "/") } },
      ...(links.email ? [{ id: "contact-email", group: g.contact, label: "Email", meta: m.mail, action: { kind: "external", href: `mailto:${links.email}` } } as PaletteItem] : []),
      { id: "contact-linkedin", group: g.contact, label: "LinkedIn", meta: m.link, action: { kind: "external", href: links.linkedin } },
      { id: "contact-x", group: g.contact, label: "X", meta: m.link, action: { kind: "external", href: links.x } },
      { id: "contact-github", group: g.contact, label: "GitHub", meta: m.link, action: { kind: "external", href: links.github } },
      { id: "language", group: g.language, label: t.palette.otherLanguage, meta: other.toUpperCase(), action: { kind: "route", to: switchLanguagePath(pathname, other) } },
    ];
  }, [t, g, m, lang, pathname]);

  const loaded = useMemo<PaletteItem[]>(() => {
    if (content.status !== "ok") return [];
    return [
      ...content.projects.map((p): PaletteItem => ({
        id: `project-${p.id}`, group: g.projects, label: p.title, meta: m.project, keywords: p.technologies,
        action: { kind: "route", to: localePath(lang, `/projects/${p.slug}`) },
      })),
      ...content.posts.map((p): PaletteItem => ({
        id: `post-${p.id}`, group: g.writing, label: p.title, meta: `${m.post} · ${formatDate(p.publishedAt ?? p.createdAt, t)}`,
        keywords: p.tags.map(({ tag }) => tag.name), action: { kind: "route", to: localePath(lang, `/writing/${p.slug}`) },
      })),
    ];
  }, [content, g, m, lang, t]);

  const typed = query.trim().length > 0;
  const results: ResultItem[] = useMemo(() => {
    if (!typed) return search(fixed, "");
    // Content first (what people usually look for), then matching pages and links.
    return [...search(loaded, query), ...search(fixed, query)];
  }, [typed, fixed, loaded, query]);
  const noResults = typed && results.length === 0 && content.status === "ok";
  const fallback = useMemo(() => (noResults ? search(fixed.filter((i) => i.id === "page-writing" || i.id === "page-projects"), "") : []), [noResults, fixed]);
  const visible = noResults ? fallback : results;
  const selected = Math.min(active, Math.max(0, visible.length - 1));

  const run = (item: ResultItem | undefined) => {
    if (!item) return;
    onClose();
    if (item.action.kind === "route") navigate(item.action.to);
    else if (item.action.href.startsWith("mailto:")) window.location.assign(item.action.href);
    else window.open(item.action.href, "_blank", "noopener,noreferrer");
  };

  // Lock page scroll while mounted (including the closing fade).
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, []);

  // Focus the input on open, and again when reopened during the closing fade.
  useEffect(() => {
    if (!closing) inputRef.current?.focus();
  }, [closing]);

  // Keep the selected row in view when moving with the keyboard.
  useEffect(() => {
    dialogRef.current?.querySelector(`[data-index="${selected}"]`)?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") { event.preventDefault(); onClose(); return; }
    if (event.key === "Tab") {
      // Trap focus inside the dialog: cycle through its visible, focusable controls.
      const focusable = [...dialogRef.current!.querySelectorAll<HTMLElement>("input, button")].filter((el) => el.offsetParent !== null);
      const i = focusable.indexOf(document.activeElement as HTMLElement);
      const next = focusable[(i + (event.shiftKey ? -1 : 1) + focusable.length) % focusable.length];
      event.preventDefault();
      next?.focus();
      return;
    }
    if (event.target !== inputRef.current || visible.length === 0) return;
    if (event.key === "ArrowDown") { event.preventDefault(); setActive((selected + 1) % visible.length); }
    else if (event.key === "ArrowUp") { event.preventDefault(); setActive((selected - 1 + visible.length) % visible.length); }
    else if (event.key === "Enter") { event.preventDefault(); run(visible[selected]); }
  };

  // Rows grouped in order of first appearance, with their index in the flat list.
  const groups: { name: string; rows: { item: ResultItem; index: number }[] }[] = [];
  visible.forEach((item, index) => {
    const last = groups[groups.length - 1];
    if (last?.name === item.group) last.rows.push({ item, index });
    else groups.push({ name: item.group, rows: [{ item, index }] });
  });
  const optionId = (index: number) => `${listId}-${index}`;
  const showContentState = typed && (content.status === "loading" || content.status === "idle" || content.status === "error");

  return createPortal(
    <div className={`palette-backdrop${closing ? " is-closing" : ""}`} inert={closing}
      onAnimationEnd={(event) => { if (closing && event.animationName === "palette-out") onClosed(); }}
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="palette" role="dialog" aria-modal="true" aria-label={t.palette.label} ref={dialogRef} onKeyDown={onKeyDown}>
        <div className="palette__input">
          <span className="palette__prompt" aria-hidden="true">›</span>
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-label={t.palette.inputLabel}
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={visible.length ? optionId(selected) : undefined}
            placeholder={t.palette.placeholder}
            value={query}
            onChange={(event) => { setQuery(event.target.value); setActive(0); }}
            autoComplete="off"
            spellCheck={false}
          />
          <kbd>esc</kbd>
          <button type="button" className="palette__close" onClick={onClose}>{t.palette.cancel}</button>
        </div>

        <div className="palette__body" id={listId} role="listbox" aria-label={t.palette.label}>
          {noResults && (
            <div className="palette__empty" role="status">
              <p>{t.palette.noResults(query.trim())}</p>
              <p className="hint">{t.palette.noResultsHint}</p>
            </div>
          )}
          {groups.map((group) => (
            <div key={group.name} role="group" aria-label={group.name}>
              <div className="palette__group meta" aria-hidden="true">{group.name}</div>
              <ul className="palette__list" role="presentation">
                {group.rows.map(({ item, index }) => (
                  <li
                    key={item.id}
                    id={optionId(index)}
                    data-index={index}
                    role="option"
                    aria-selected={index === selected}
                    className="palette__item"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => run(item)}
                  >
                    <span className="palette__item-label"><Parts parts={item.labelParts} /></span>
                    <span className="meta"><Parts parts={item.metaParts} /></span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {showContentState && (
            <>
              <div className="palette__group meta">{g.content}</div>
              {content.status === "error" ? (
                <div className="palette__notice" role="alert">
                  <span>{t.palette.couldntLoad}</span>
                  <button type="button" className="btn-secondary" onClick={onRetry}>{t.errors.tryAgain}</button>
                </div>
              ) : (
                <div className="palette__skeleton" aria-busy="true">
                  <span className="skeleton" style={{ width: "70%" }} />
                  <span className="skeleton" style={{ width: "55%" }} />
                  <span className="skeleton" style={{ width: "62%" }} />
                </div>
              )}
            </>
          )}
        </div>

        <div className="palette__foot meta" aria-hidden="true">
          <span>{t.palette.hints.move}</span><span>{t.palette.hints.open}</span><span>{t.palette.hints.close}</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
