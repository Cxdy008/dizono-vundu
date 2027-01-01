// Pieces for the inner pages (guide › Components 13–20), on the classes in components.css.
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useLang, useStrings } from "../i18n/language";
import type { Lang } from "../i18n/strings";

/** 13 · Back link, meta line, the page's one display title, a lede, then optional links. */
/** `lang` is the language of the title and lede, when it may differ from the page's. */
export function PageHead({ back, meta, title, lede, lang, children }: { back?: { label: string; to: string }; meta?: ReactNode; title: string; lede?: string; lang?: Lang; children?: ReactNode }) {
  return (
    <header className="page-head">
      {back && <Link className="link link--meta page-head__back" to={back.to}>{back.label}</Link>}
      {meta && <span className="page-head__meta meta">{meta}</span>}
      <h1 className="page-head__title" lang={lang}>{title}</h1>
      {lede && <p className="page-head__lede" lang={lang}>{lede}</p>}
      {children}
    </header>
  );
}

/** 20 · Not found / couldn't load, where the content would be, with one way on. */
export function FullState({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  return (
    <div className="full-state">
      <h1 className="full-state__title">{title}</h1>
      <p className="full-state__body">{body}</p>
      <div className="full-state__actions">{children}</div>
    </div>
  );
}

/** The secondary "Try again" button, keeping its width while it works. */
export function RetryButton({ onRetry, retrying }: { onRetry: () => void; retrying: boolean }) {
  const t = useStrings();
  return (
    <button type="button" className="btn-secondary" onClick={retrying ? undefined : onRetry} aria-busy={retrying}>
      {t.errors.tryAgain}
    </button>
  );
}

/** 18 · A cover or project image; removed entirely if it fails to load. */
export function Media({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <figure className="media">
      <img src={src} alt={alt} onError={() => setFailed(true)} />
    </figure>
  );
}

/** 06 · "PT" / "EN" after a title whose text isn't in the page's language. Nothing when it is. */
export function LangMark({ lang }: { lang: Lang }) {
  const page = useLang();
  const t = useStrings();
  if (lang === page) return null;
  const label = t.pages.language.mark(t.pages.language.names[lang]);
  return <span className="lang-mark" title={label}><span aria-hidden="true">{lang.toUpperCase()}</span><span className="visually-hidden">{label}</span></span>;
}

/** 21 · "This post is only in English." when the original is shown on a page in the other language. */
export function LangNote({ lang, text, className = "" }: { lang: Lang; text: (name: string) => string; className?: string }) {
  const page = useLang();
  const t = useStrings();
  if (lang === page) return null;
  return (
    <p className={`lang-note ${className}`.trim()}>
      <span className="lang-mark" aria-hidden="true">{lang.toUpperCase()}</span>
      {text(t.pages.language.names[lang])}
    </p>
  );
}
