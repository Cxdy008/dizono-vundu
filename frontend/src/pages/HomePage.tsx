import { api } from "../api/client";
import { useResource } from "../api/useResource";
import { PostEntry, ProjectEntry } from "../components/Entries";
import { Hero } from "../components/Hero";
import { InlineError, Section, SkeletonList } from "../components/Section";
import { TechStrip } from "../components/TechStrip";
import { HOME_POSTS, HOME_PROJECTS } from "../content/site";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { localePath, useLang, useStrings } from "../i18n/language";

const loadProjects = (signal: AbortSignal) => api.projects(signal).then((all) => all.slice(0, HOME_PROJECTS));
const loadPosts = (signal: AbortSignal) => api.latestPosts(HOME_POSTS, signal);

/**
 * Home (boards 1.1): hero, technology strip, featured projects and latest posts.
 * Each list loads on its own: a skeleton first, an inline error with "Try again" if it
 * fails, and nothing at all when there is nothing to show (e.g. no posts published yet).
 */
export function HomePage() {
  const lang = useLang();
  const t = useStrings();
  const projects = useResource(loadProjects);
  const posts = useResource(loadPosts);
  useDocumentTitle(null, t.hero.pitch);

  return (
    <>
      <Hero />
      <TechStrip />

      {!(projects.state.status === "ok" && projects.state.data.length === 0) && (
        <Section title={t.projects.title} more={{ label: t.projects.more, to: localePath(lang, "/projects") }}>
          {projects.state.status === "loading" && <SkeletonList variant="project" widths={[55, 70, 35, 60]} />}
          {projects.state.status === "error" && (
            <InlineError message={t.errors.couldntLoad(t.projects.what)} retryLabel={t.errors.tryAgain} onRetry={projects.retry} retrying={projects.retrying} />
          )}
          {projects.state.status === "ok" && (
            <ul className="trace">{projects.state.data.map((p) => <ProjectEntry key={p.id} project={p} />)}</ul>
          )}
        </Section>
      )}

      {!(posts.state.status === "ok" && posts.state.data.length === 0) && (
        <Section title={t.posts.title} more={{ label: t.posts.more, to: localePath(lang, "/writing") }}>
          {posts.state.status === "loading" && <SkeletonList variant="post" widths={[65, 55, 50]} />}
          {posts.state.status === "error" && (
            <InlineError message={t.errors.couldntLoad(t.posts.what)} retryLabel={t.errors.tryAgain} onRetry={posts.retry} retrying={posts.retrying} />
          )}
          {posts.state.status === "ok" && (
            <ul className="trace trace--posts">{posts.state.data.map((p) => <PostEntry key={p.id} post={p} />)}</ul>
          )}
        </Section>
      )}
    </>
  );
}
