import { Link, useNavigate, useSearchParams } from "react-router";
import { useResource } from "../api/useResource";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { adminApi, formatDatePt, type Counts } from "./api";
import { AdminHead, InlineRetry, LangCell, StatePill } from "./parts";

type Status = "draft" | "published" | undefined;
const TABS: { status: Status; label: string; count: keyof Counts }[] = [
  { status: undefined, label: "Todos", count: "all" },
  { status: "draft", label: "Rascunhos", count: "draft" },
  { status: "published", label: "Publicados", count: "published" },
];

const HEADERS = (
  <thead><tr><th>Título</th><th>Estado</th><th className="col-optional">Língua</th><th className="col-optional">Categoria</th><th>Publicado</th></tr></thead>
);

/** 4.2 · All posts, drafts included, newest first; the whole row opens the editor. Filter and page live in the URL. */
export function PostsPage() {
  useDocumentTitle("Posts · admin");
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const status = (["draft", "published"] as const).find((s) => s === params.get("status"));
  const page = Math.max(1, Number(params.get("page")) || 1);
  const { state, retry, retrying, refreshing } = useResource((signal) => adminApi.posts({ page, status }, signal), [page, status]);
  const categories = useResource((signal) => adminApi.categories(signal));
  const noCategories = categories.state.status === "ok" && categories.state.data.length === 0;

  const href = (s: Status, p = 1) => {
    const search = new URLSearchParams();
    if (s) search.set("status", s);
    if (p > 1) search.set("page", String(p));
    const text = search.toString();
    return `/admin/posts${text ? `?${text}` : ""}`;
  };
  const counts = state.status === "ok" ? state.data.meta.counts : null;

  const head = (
    <AdminHead title="Posts">
      {noCategories && <span className="field__hint">Cria primeiro uma <Link className="link" to="/admin/taxonomy">categoria</Link>.</span>}
      <button type="button" className="btn-primary" disabled={noCategories} onClick={() => navigate("/admin/posts/new")}>Novo post</button>
    </AdminHead>
  );

  // Nothing written at all: one line and the way forward.
  if (state.status === "ok" && counts?.all === 0) {
    return (
      <>
        {head}
        <div className="full-state admin-list-empty">
          <h2 className="full-state__title">Ainda não há posts.</h2>
          {noCategories ? (
            <>
              <p className="full-state__body">Cada post pertence a uma categoria. Cria a primeira e volta aqui.</p>
              <div className="full-state__actions"><Link className="btn-secondary" to="/admin/taxonomy">Criar categoria</Link></div>
            </>
          ) : (
            <>
              <p className="full-state__body">O primeiro fica como rascunho até o publicares.</p>
              <div className="full-state__actions"><Link className="btn-secondary" to="/admin/posts/new">Novo post</Link></div>
            </>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      {head}
      <nav className="filters admin-filters" aria-label="Estado">
        <ul className="filters__list">
          {TABS.map((tab) => (
            <li key={tab.label}>
              <Link className="nav-link" to={href(tab.status)} aria-current={tab.status === status ? "page" : undefined}>
                {tab.label} {counts && <span className="meta">{counts[tab.count]}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {state.status === "loading" && (
        <div className="table-wrap">
          <table className="table" aria-busy="true">{HEADERS}<tbody>
            {[70, 85, 55, 62, 78].map((w) => (
              <tr key={w}>
                <td className="table__title"><span className="skeleton skeleton--line" style={{ width: `${w}%` }} /></td>
                <td><span className="skeleton skeleton--meta" style={{ width: 64 }} /></td>
                <td className="col-optional"><span className="skeleton skeleton--meta" style={{ width: 32 }} /></td>
                <td className="col-optional"><span className="skeleton skeleton--meta" style={{ width: 72 }} /></td>
                <td><span className="skeleton skeleton--meta" style={{ width: 80 }} /></td>
              </tr>
            ))}
          </tbody></table>
        </div>
      )}

      {state.status === "error" && <InlineRetry message="Não foi possível carregar os posts." onRetry={retry} retrying={retrying} />}

      {state.status === "ok" && state.data.data.length === 0 && (
        <p className="full-state__body admin-tail">
          {status === "draft" ? "Não há rascunhos." : status === "published" ? "Nada publicado ainda." : "Esta página está vazia."}{" "}
          <Link className="link" to={href(undefined)}>Ver todos</Link>
        </p>
      )}

      {state.status === "ok" && state.data.data.length > 0 && (
        <>
          <div className={`table-wrap${refreshing ? " is-refreshing" : ""}`}>
            <table className="table">{HEADERS}<tbody>
              {state.data.data.map((post) => (
                <tr key={post.id}>
                  <td className="table__title"><Link className="table__link" to={`/admin/posts/${post.id}`}>{post.title}</Link></td>
                  <td><StatePill published={post.published} /></td>
                  <td className="col-optional"><LangCell lang={post.lang} translations={post.translations} /></td>
                  <td className="col-optional">{post.category?.name ?? "—"}</td>
                  <td className="meta">{post.published ? formatDatePt(post.publishedAt) : "—"}</td>
                </tr>
              ))}
            </tbody></table>
          </div>
          {state.data.meta.totalPages > 1 && (
            <nav className="pager" aria-label="Páginas">
              {page > 1 ? <Link className="link link--meta pager__end" to={href(status, page - 1)}>← recentes</Link>
                : <span className="pager__end is-disabled" aria-disabled="true">← recentes</span>}
              <span className="meta">página {page} de {state.data.meta.totalPages}</span>
              {page < state.data.meta.totalPages ? <Link className="link link--meta pager__end" to={href(status, page + 1)}>antigos →</Link>
                : <span className="pager__end is-disabled" aria-disabled="true">antigos →</span>}
            </nav>
          )}
        </>
      )}
    </>
  );
}
