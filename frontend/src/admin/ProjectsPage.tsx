import { Link, useNavigate } from "react-router";
import { useResource } from "../api/useResource";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { adminApi } from "./api";
import { AdminHead, InlineRetry, LangCell } from "./parts";

const HEADERS = <thead><tr><th>Título</th><th><span className="visually-hidden">Destaque</span></th><th>Ordem</th><th className="col-optional">Língua</th><th className="col-optional">Tecnologias</th></tr></thead>;

/** 4.4 · Projects in the site's order: featured first, then order, then newest. */
export function ProjectsPage() {
  useDocumentTitle("Projetos · admin");
  const navigate = useNavigate();
  const { state, retry, retrying } = useResource((signal) => adminApi.projects(signal));
  const head = <AdminHead title="Projetos"><button type="button" className="btn-primary" onClick={() => navigate("/admin/projects/new")}>Novo projeto</button></AdminHead>;

  if (state.status === "ok" && state.data.length === 0) {
    return (
      <>
        {head}
        <div className="full-state admin-list-empty">
          <h2 className="full-state__title">Ainda não há projetos.</h2>
          <p className="full-state__body">Aparecem na home e em Projetos assim que os criares.</p>
          <div className="full-state__actions"><Link className="btn-secondary" to="/admin/projects/new">Novo projeto</Link></div>
        </div>
      </>
    );
  }

  return (
    <>
      {head}
      {state.status === "error" && <InlineRetry message="Não foi possível carregar os projetos." onRetry={retry} retrying={retrying} />}
      {state.status === "loading" && (
        <div className="table-wrap"><table className="table" aria-busy="true">{HEADERS}<tbody>
          {[60, 80, 40, 55].map((w) => (
            <tr key={w}><td className="table__title"><span className="skeleton skeleton--line" style={{ width: `${w}%` }} /></td><td />
              <td><span className="skeleton skeleton--meta" style={{ width: 16 }} /></td>
              <td className="col-optional"><span className="skeleton skeleton--meta" style={{ width: 32 }} /></td>
              <td className="col-optional"><span className="skeleton skeleton--meta" style={{ width: 120 }} /></td></tr>
          ))}
        </tbody></table></div>
      )}
      {state.status === "ok" && (
        <>
          <div className="table-wrap"><table className="table">{HEADERS}<tbody>
            {state.data.map((p) => (
              <tr key={p.id}>
                <td className="table__title"><Link className="table__link" to={`/admin/projects/${p.id}`}>{p.title}</Link></td>
                <td>{p.featured && <span className="state-pill state-pill--neutral">Destaque</span>}</td>
                <td className="meta">{p.order ?? "—"}</td>
                <td className="col-optional"><LangCell lang={p.lang} translations={p.translations} /></td>
                <td className="col-optional">{p.technologies.join(", ")}</td>
              </tr>
            ))}
          </tbody></table></div>
          <p className="field__hint admin-note">A ordem no site: em destaque primeiro, depois pelo número de ordem, depois os mais recentes.</p>
        </>
      )}
    </>
  );
}
