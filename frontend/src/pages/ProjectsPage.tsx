import { api } from "../api/client";
import { useResource } from "../api/useResource";
import { ProjectEntry } from "../components/Entries";
import { PageHead } from "../components/Inner";
import { InlineError, SkeletonList } from "../components/Section";
import { links } from "../content/site";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useLang, useStrings } from "../i18n/language";

/** 2.1 · All projects on the rail, in the API's order (featured, then `order`, then newest). */
export function ProjectsPage() {
  const t = useStrings();
  const p = t.pages.projects;
  const lang = useLang();
  const projects = useResource((signal) => api.projects(lang, signal), [lang]);
  useDocumentTitle(p.title, p.lede);

  return (
    <>
      <PageHead title={p.title} lede={p.lede} />
      {projects.state.status === "loading" && <SkeletonList variant="project" widths={[55, 70, 40, 62]} />}
      {projects.state.status === "error" && (
        <InlineError message={t.errors.couldntLoad(t.projects.what)} retryLabel={t.errors.tryAgain} onRetry={projects.retry} retrying={projects.retrying} />
      )}
      {projects.state.status === "ok" && (projects.state.data.length === 0
        ? <p className="full-state__body" style={{ margin: 0 }}>{p.empty} <a className="link" href={links.github} target="_blank" rel="noopener noreferrer">GitHub ↗</a></p>
        : <ul className="trace">{projects.state.data.map((project) => <ProjectEntry key={project.id} project={project} />)}</ul>)}
    </>
  );
}
