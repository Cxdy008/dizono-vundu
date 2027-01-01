import { useParams } from "react-router";
import { api } from "../api/client";
import { useResource } from "../api/useResource";
import { FullState, Media, PageHead, RetryButton } from "../components/Inner";
import { Prose } from "../components/Prose";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { localePath, useLang, useStrings } from "../i18n/language";
import { Link } from "react-router";

/** 2.2 · One project: links, image and the optional Markdown write-up. */
export function ProjectPage() {
  const { slug = "" } = useParams();
  const lang = useLang();
  const t = useStrings();
  const p = t.pages.projects;
  const project = useResource((signal) => api.project(slug, signal), [slug]);
  const all = localePath(lang, "/projects");
  const data = project.state.status === "ok" ? project.state.data : null;
  useDocumentTitle(data ? data.title : project.state.status === "error" ? (project.state.notFound ? p.notFoundTitle : p.errorTitle) : null, data?.description);

  if (project.state.status === "error") {
    return project.state.notFound
      ? <FullState title={p.notFoundTitle} body={p.notFoundBody}><Link className="link" to={all}>{p.seeAll}</Link></FullState>
      : <FullState title={p.errorTitle} body={t.pages.tryAgainBody}><RetryButton onRetry={project.retry} retrying={project.retrying} /><Link className="link" to={all}>{p.seeAll}</Link></FullState>;
  }

  if (!data || project.refreshing) {
    return (
      <header className="page-head" aria-busy="true">
        <Link className="link link--meta page-head__back" to={all}>{p.back}</Link>
        <span className="skeleton skeleton--display" />
        <span className="skeleton skeleton--line" style={{ marginTop: "var(--space-6)" }} />
        <span className="skeleton skeleton--line" style={{ width: "80%" }} />
        <span className="skeleton skeleton--meta" />
      </header>
    );
  }

  return (
    <article>
      <PageHead back={{ label: p.back, to: all }} title={data.title} lede={data.description}>
        <div className="page-head__links">
          <ul className="tech meta" aria-label={t.projects.technologies}>{data.technologies.map((tech) => <li key={tech}>{tech}</li>)}</ul>
          <span className="entry__actions">
            <a className="link" href={data.githubUrl} target="_blank" rel="noopener noreferrer">GitHub</a>
            {data.deployUrl && <a className="link" href={data.deployUrl} target="_blank" rel="noopener noreferrer">{t.projects.live}</a>}
          </span>
        </div>
      </PageHead>
      {data.imageUrl && <Media key={data.imageUrl} src={data.imageUrl} alt={data.title} />}
      {data.content && <Prose source={data.content} />}
    </article>
  );
}
