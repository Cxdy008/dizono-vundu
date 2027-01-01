import { useId, type ReactNode } from "react";
import { Link } from "react-router";

/** A home section: label column (title + "all …" link) and the content beside it. */
export function Section({ title, more, children }: { title: string; more: { label: string; to: string }; children: ReactNode }) {
  const id = useId();
  return (
    <section className="section" aria-labelledby={id}>
      <header>
        <h2 className="section__title" id={id}>{title}</h2>
        <Link className="link link--meta section__more" to={more.to}>{more.label}</Link>
      </header>
      <div>{children}</div>
    </section>
  );
}

/** One section couldn't load: says so in place; the button keeps its width while retrying. */
export function InlineError({ message, retryLabel, onRetry, retrying }: { message: string; retryLabel: string; onRetry: () => void; retrying: boolean }) {
  return (
    <div className="inline-error" role="alert">
      <p className="inline-error__text">{message}</p>
      <button type="button" className="btn-secondary" onClick={retrying ? undefined : onRetry} aria-busy={retrying}>
        {retryLabel}
      </button>
    </div>
  );
}

/** Skeleton entries on the rail, shaped like the real ones so nothing jumps. */
export function SkeletonList({ variant, widths }: { variant: "project" | "post"; widths: number[] }) {
  return (
    <ul className={`trace${variant === "post" ? " trace--posts" : ""}`} aria-busy="true">
      {widths.map((width, i) => (
        <li key={i} className="is-loading">
          <div className="entry">
            {variant === "post" && <span className="skeleton skeleton--meta" style={{ width: "22%", margin: "var(--space-1) 0 var(--space-2)" }} />}
            <span className="skeleton skeleton--title" style={{ width: `${width}%` }} />
            <span className="skeleton skeleton--line" />
            {variant === "project" && <span className="skeleton skeleton--line" />}
            <span className="skeleton skeleton--line" style={{ width: `${width + 15}%` }} />
            {variant === "project" && <span className="skeleton skeleton--meta" />}
          </div>
        </li>
      ))}
    </ul>
  );
}
