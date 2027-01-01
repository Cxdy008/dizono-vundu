import { Link } from "react-router";
import { LangMark } from "./Inner";
import type { PostSummary, Project } from "../api/types";
import { formatDate, localePath, useLang, useStrings } from "../i18n/language";

/** A project on the trace rail. The title link covers the row; GitHub / Live sit above it. */
export function ProjectEntry({ project }: { project: Project }) {
  const lang = useLang();
  const t = useStrings();
  return (
    <li>
      <article className="entry">
        <h3 className="entry__title">
          <Link className="entry__link" to={localePath(lang, `/projects/${project.slug}`)} lang={project.lang}>{project.title}</Link>
          <LangMark lang={project.lang} />
        </h3>
        <p className="entry__text" lang={project.lang}>{project.description}</p>
        <div className="entry__foot">
          <ul className="tech meta" aria-label={t.projects.technologies}>
            {project.technologies.map((tech) => <li key={tech}>{tech}</li>)}
          </ul>
          <span className="entry__actions">
            <a className="link" href={project.githubUrl} target="_blank" rel="noopener noreferrer">GitHub</a>
            {project.deployUrl && <a className="link" href={project.deployUrl} target="_blank" rel="noopener noreferrer">{t.projects.live}</a>}
          </span>
        </div>
      </article>
    </li>
  );
}

export function PostEntry({ post }: { post: PostSummary }) {
  const lang = useLang();
  const t = useStrings();
  const date = post.publishedAt ?? post.createdAt;
  return (
    <li>
      <article className="entry">
        <span className="entry__meta meta">
          <time dateTime={date}>{formatDate(date, t)}</time> · {t.posts.readingTime(post.readingMinutes)}
        </span>
        <h3 className="entry__title">
          <Link className="entry__link" to={localePath(lang, `/writing/${post.slug}`)} lang={post.lang}>{post.title}</Link>
          <LangMark lang={post.lang} />
        </h3>
        <p className="entry__text" lang={post.lang}>{post.summary}</p>
      </article>
    </li>
  );
}
