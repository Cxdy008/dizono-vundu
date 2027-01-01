// Pieces for the inner pages (guide › Components 13–20), on the classes in components.css.
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useStrings } from "../i18n/language";

/** 13 · Back link, meta line, the page's one display title, a lede, then optional links. */
export function PageHead({ back, meta, title, lede, children }: { back?: { label: string; to: string }; meta?: ReactNode; title: string; lede?: string; children?: ReactNode }) {
  return (
    <header className="page-head">
      {back && <Link className="link link--meta page-head__back" to={back.to}>{back.label}</Link>}
      {meta && <span className="page-head__meta meta">{meta}</span>}
      <h1 className="page-head__title">{title}</h1>
      {lede && <p className="page-head__lede">{lede}</p>}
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
