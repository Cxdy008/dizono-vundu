import { Link, useParams } from "react-router";
import { api } from "../api/client";
import type { PostDetail } from "../api/types";
import { useResource } from "../api/useResource";
import { FullState, LangNote, Media, PageHead, RetryButton } from "../components/Inner";
import { Prose } from "../components/Prose";
import { readingMinutes } from "../content/readingTime";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { formatDate, localePath, useLang, useStrings } from "../i18n/language";

/**
 * 3.2 · One post. A draft (only returned to a session) shows as a preview with a strip
 * saying so, and has no previous / next.
 */
export function PostPage() {
  const { slug = "" } = useParams();
  const lang = useLang();
  const t = useStrings();
  const w = t.pages.writing;
  const post = useResource((signal) => api.post(slug, lang, signal), [slug, lang]);
  const all = localePath(lang, "/writing");
  const data = post.state.status === "ok" && !post.refreshing ? post.state.data : null;
  useDocumentTitle(data ? data.title : post.state.status === "error" ? (post.state.notFound ? w.notFoundTitle : w.errorTitle) : null, data?.summary);

  if (post.state.status === "error") {
    return post.state.notFound
      ? <FullState title={w.notFoundTitle} body={w.notFoundBody}><Link className="link" to={all}>{w.seeAll}</Link></FullState>
      : <FullState title={w.errorTitle} body={t.pages.tryAgainBody}><RetryButton onRetry={post.retry} retrying={post.retrying} /><Link className="link" to={all}>{w.seeAll}</Link></FullState>;
  }

  if (!data) {
    return (
      <>
        <header className="page-head" aria-busy="true">
          <Link className="link link--meta page-head__back" to={all}>{w.back}</Link>
          <span className="skeleton skeleton--meta" style={{ width: "30%", margin: "0 0 var(--space-3)" }} />
          <span className="skeleton skeleton--display" />
          <span className="skeleton skeleton--line" style={{ marginTop: "var(--space-6)" }} />
          <span className="skeleton skeleton--line" style={{ width: "75%" }} />
        </header>
        <div style={{ maxWidth: "var(--width-reading)" }}>
          {[100, 100, 100, 100, 60].map((width, i) => <span key={i} className="skeleton skeleton--line" style={{ width: `${width}%` }} />)}
        </div>
      </>
    );
  }

  const meta = [
    data.published && data.publishedAt ? <time key="d" dateTime={data.publishedAt}>{formatDate(data.publishedAt, t)}</time> : w.notPublished,
    t.posts.readingTime(readingMinutes(data.content)),
    data.category?.name,
  ].filter(Boolean).flatMap((part, i) => (i === 0 ? [part] : [" · ", part]));

  return (
    <article>
      {!data.published && (
        <p className="draft-banner" role="note"><strong>{w.draft}</strong> {w.draftNote}</p>
      )}
      <PageHead back={{ label: w.back, to: all }} meta={meta} title={data.title} lede={data.summary} lang={data.lang}>
        <LangNote lang={data.lang} text={t.pages.language.post} />
      </PageHead>
      {data.coverImage && <Media key={data.coverImage} src={data.coverImage} alt="" />}
      <Prose source={data.content} lang={data.lang} />
      <ArticleFoot post={data} />
    </article>
  );
}

/** 19 · Tags (each opens the list filtered by it), then previous / next for published posts. */
function ArticleFoot({ post }: { post: PostDetail }) {
  const lang = useLang();
  const t = useStrings();
  const w = t.pages.writing;
  const adjacent = useResource(
    (signal) => (post.published ? api.adjacent(post.id, lang, signal) : Promise.resolve({ previous: null, next: null })),
    [post.id, post.published, lang],
  );
  const links = adjacent.state.status === "ok" ? adjacent.state.data : null;
  const hasNav = Boolean(links?.previous || links?.next);
  if (post.tags.length === 0 && !hasNav) return null;

  return (
    <footer className="article-foot">
      {post.tags.length > 0 && (
        <ul className="tags" aria-label={w.tags}>
          {post.tags.map(({ tag }) => (
            <li key={tag.id}><Link className="link link--meta" to={`${localePath(lang, "/writing")}?tag=${encodeURIComponent(tag.slug)}`}>#{tag.slug}</Link></li>
          ))}
        </ul>
      )}
      {hasNav && (
        <nav className="post-nav" aria-label={w.more}>
          {links?.previous && (
            <div className="entry">
              <span className="entry__meta meta">{w.previous}</span>
              <h3 className="entry__title"><Link className="entry__link" to={localePath(lang, `/writing/${links.previous.slug}`)} lang={links.previous.lang}>{links.previous.title}</Link></h3>
            </div>
          )}
          {links?.next && (
            <div className="entry post-nav__next">
              <span className="entry__meta meta">{w.next}</span>
              <h3 className="entry__title"><Link className="entry__link" to={localePath(lang, `/writing/${links.next.slug}`)} lang={links.next.lang}>{links.next.title}</Link></h3>
            </div>
          )}
        </nav>
      )}
    </footer>
  );
}
