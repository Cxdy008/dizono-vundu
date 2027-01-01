import { useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router";
import { api } from "../api/client";
import { useResource } from "../api/useResource";
import { PostEntry } from "../components/Entries";
import { PageHead } from "../components/Inner";
import { InlineError, SkeletonList } from "../components/Section";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { localePath, useLang, useStrings } from "../i18n/language";

const PAGE_SIZE = 10;
const loadTaxonomy = (signal: AbortSignal) => Promise.all([api.categories(signal), api.tags(signal)]);

/**
 * 3.1 · Published posts, newest first, filtered by category (or a tag from a post) and
 * paged. Filter and page live in the URL (`?category=&tag=&page=`), so a view can be shared.
 * Changing them keeps the current list on screen, dimmed, until the new one arrives.
 */
export function WritingPage() {
  const lang = useLang();
  const t = useStrings();
  const w = t.pages.writing;
  const [params, setParams] = useSearchParams();
  const category = params.get("category") ?? undefined;
  const tag = params.get("tag") ?? undefined;
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  useDocumentTitle(w.title, w.lede);

  const posts = useResource((signal) => api.posts({ page, limit: PAGE_SIZE, category, tag, lang }, signal), [page, category, tag, lang]);
  const taxonomy = useResource(loadTaxonomy);
  const listRef = useRef<HTMLDivElement>(null);
  const base = localePath(lang, "/writing");

  const href = (next: { category?: string; tag?: string; page?: number }) => {
    const search = new URLSearchParams();
    if (next.category) search.set("category", next.category);
    if (next.tag) search.set("tag", next.tag);
    if (next.page && next.page > 1) search.set("page", String(next.page));
    const query = search.toString();
    return query ? `${base}?${query}` : base;
  };

  // A page past the end (e.g. after posts were removed) goes to the last page that exists.
  const totalPages = posts.state.status === "ok" ? posts.state.data.meta.totalPages : 0;
  useEffect(() => {
    if (totalPages > 0 && page > totalPages) {
      const next = new URLSearchParams(params);
      next.set("page", String(totalPages));
      setParams(next, { replace: true });
    }
  }, [totalPages, page, params, setParams]);

  // After a new page arrives, bring the top of the list into view if it scrolled away.
  const shownPage = posts.state.status === "ok" ? posts.state.data.meta.page : page;
  useEffect(() => {
    const top = listRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) listRef.current?.scrollIntoView({ block: "start" });
  }, [shownPage]);

  const categories = taxonomy.state.status === "ok" ? taxonomy.state.data[0] : [];
  const tags = taxonomy.state.status === "ok" ? taxonomy.state.data[1] : [];
  const activeCategory = categories.find((c) => c.slug === category);
  const activeTag = tags.find((x) => x.slug === tag);
  const filtered = Boolean(category || tag);
  const filterName = activeCategory?.name ?? activeTag?.name ?? category ?? tag ?? "";
  const nothingAtAll = posts.state.status === "ok" && posts.state.data.meta.total === 0 && !filtered;

  return (
    <>
      <PageHead title={w.title} lede={w.lede} />

      {!nothingAtAll && categories.length > 0 && (
        <nav className="filters" aria-label={w.categories}>
          <ul className="filters__list">
            <li><Link className="nav-link" to={href({})} aria-current={!category ? "page" : undefined}>{w.all}</Link></li>
            {categories.map((c) => (
              <li key={c.id}><Link className="nav-link" to={href({ category: c.slug })} aria-current={c.slug === category ? "page" : undefined}>{c.name}</Link></li>
            ))}
          </ul>
          {tag && <span className="meta filters__tag">{w.tag} <strong>{activeTag?.name ?? tag}</strong></span>}
          {filtered && <Link className="link link--meta filters__clear" to={href({})}>{w.clear}</Link>}
        </nav>
      )}

      <div ref={listRef} style={{ scrollMarginTop: "var(--space-8)" }}>
        {posts.state.status === "loading" && <SkeletonList variant="post" widths={[65, 55, 50]} />}
        {posts.state.status === "error" && (
          <InlineError message={t.errors.couldntLoad(t.posts.what)} retryLabel={t.errors.tryAgain} onRetry={posts.retry} retrying={posts.retrying} />
        )}
        {posts.state.status === "ok" && (
          nothingAtAll
            ? <p className="full-state__body" style={{ margin: 0 }}>{w.empty}</p>
            : posts.state.data.data.length === 0
              ? <p className="full-state__body" style={{ margin: 0 }}>{w.filterEmpty(filterName)} <Link className="link" to={href({})}>{w.showAll}</Link></p>
              : (
                <>
                  <ul className={`trace trace--posts${posts.refreshing ? " is-stale" : ""}`} aria-busy={posts.refreshing || undefined}>
                    {posts.state.data.data.map((post) => <PostEntry key={post.id} post={post} />)}
                  </ul>
                  {posts.state.data.meta.totalPages > 1 && (
                    <nav className="pager" aria-label={w.pages}>
                      {shownPage > 1
                        ? <Link className="link link--meta pager__end" to={href({ category, tag, page: shownPage - 1 })}>{w.newer}</Link>
                        : <span className="pager__end is-disabled" aria-disabled="true">{w.newer}</span>}
                      <span className="meta">{w.pageOf(shownPage, posts.state.data.meta.totalPages)}</span>
                      {shownPage < posts.state.data.meta.totalPages
                        ? <Link className="link link--meta pager__end" to={href({ category, tag, page: shownPage + 1 })}>{w.older}</Link>
                        : <span className="pager__end is-disabled" aria-disabled="true">{w.older}</span>}
                    </nav>
                  )}
                </>
              )
        )}
      </div>
    </>
  );
}
