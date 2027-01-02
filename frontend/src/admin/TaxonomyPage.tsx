import { useState } from "react";
import { useResource } from "../api/useResource";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { AdminError, adminApi, describeError, slugify, type Counted } from "./api";
import { AdminHead, Dialog, InlineRetry } from "./parts";

type Item = Counted<{ id: string; name: string; slug: string }>;
type Kind = "categoria" | "tag";

const posts = (n: number) => `${n} post${n === 1 ? "" : "s"}`;

/** One list (categories or tags): add inline, rename in the row, delete with a dialog. Each list loads on its own. */
function TaxonomyList({ kind, title }: { kind: Kind; title: string }) {
  const isCategory = kind === "categoria";
  const { state, retry, retrying } = useResource((signal) => (isCategory ? adminApi.categories(signal) : adminApi.tags(signal)));
  const [items, setItems] = useState<Item[] | null>(null);
  const list = items ?? (state.status === "ok" ? state.data : null);

  const [adding, setAdding] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rowError, setRowError] = useState<{ id: string; message: string } | null>(null);
  const [removing, setRemoving] = useState<Item | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const conflict = (error: unknown) => error instanceof AdminError && error.status === 409
    ? `Já existe uma ${kind} com este nome.` : describeError(error, "Não foi possível guardar. Tenta de novo.");

  const add = async () => {
    const name = (adding ?? "").trim();
    if (!name) { setAddError(`Escreve o nome da ${kind}.`); return; }
    setBusy(true); setAddError(null);
    try {
      const created = isCategory ? await adminApi.createCategory(name, slugify(name)) : await adminApi.createTag(name, slugify(name));
      setItems([...(list ?? []), { ...created, postCount: 0 }].sort((a, b) => a.name.localeCompare(b.name, "pt")));
      setAdding(null);
    } catch (error) { setAddError(conflict(error)); } finally { setBusy(false); }
  };

  const rename = async () => {
    if (!editing) return;
    const name = editing.name.trim();
    if (!name) { setEditError(`Escreve o nome da ${kind}.`); return; }
    setBusy(true); setEditError(null);
    try {
      const updated = isCategory ? await adminApi.updateCategory(editing.id, name, slugify(name)) : await adminApi.updateTag(editing.id, name, slugify(name));
      setItems((list ?? []).map((i) => (i.id === updated.id ? { ...i, ...updated } : i)).sort((a, b) => a.name.localeCompare(b.name, "pt")));
      setEditing(null);
    } catch (error) { setEditError(conflict(error)); } finally { setBusy(false); }
  };

  const askRemove = (item: Item) => {
    // A category with posts can't go (the database refuses it): say why on its row.
    if (isCategory && item.postCount > 0) {
      setRowError({ id: item.id, message: `Tem ${posts(item.postCount)}. Muda-os de categoria antes de a apagar.` });
      return;
    }
    setRowError(null); setRemoveError(null); setRemoving(item);
  };

  const remove = async () => {
    if (!removing) return;
    setBusy(true); setRemoveError(null);
    try {
      if (isCategory) await adminApi.deleteCategory(removing.id); else await adminApi.deleteTag(removing.id);
      setItems((list ?? []).filter((i) => i.id !== removing.id));
      setRemoving(null);
    } catch (error) {
      setRemoveError(error instanceof AdminError && error.status === 409
        ? "Ainda tem posts. Muda-os de categoria antes de a apagar." : describeError(error, "Não foi possível apagar. Tenta de novo."));
    } finally { setBusy(false); }
  };

  return (
    <section>
      <h2 className="section__title">{title} {list && <span className="meta">{list.length}</span>}</h2>

      {state.status === "loading" && !list && (
        <table className="table" aria-busy="true"><tbody>
          {[50, 65, 40].map((w) => <tr key={w}><td><span className="skeleton skeleton--line" style={{ width: `${w}%` }} /></td></tr>)}
        </tbody></table>
      )}
      {state.status === "error" && !list && <InlineRetry message={`Não foi possível carregar as ${kind}s.`} onRetry={retry} retrying={retrying} />}

      {list && list.length === 0 && adding === null && (
        <p className="field__hint admin-message--block">
          {isCategory ? "Ainda não há categorias. Cada post precisa de uma." : "Ainda não há tags. São opcionais."}
        </p>
      )}

      {list && list.length > 0 && (
        <table className="table table--fixed">
          <colgroup><col /><col className="table__count" /><col className="table__actions-col" /></colgroup>
          <tbody>
            {list.map((item) => editing?.id === item.id ? (
              <tr key={item.id}><td colSpan={3}>
                <form className="inline-form" onSubmit={(e) => { e.preventDefault(); void rename(); }}>
                  <input className="input" aria-label={`Nome da ${kind}`} value={editing.name} autoFocus aria-invalid={!!editError || undefined}
                    disabled={busy} onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    onKeyDown={(e) => { if (e.key === "Escape") setEditing(null); }} />
                  <button className="btn-primary" aria-busy={busy}>Guardar</button>
                  <button type="button" className="btn-secondary" disabled={busy} onClick={() => setEditing(null)}>Cancelar</button>
                </form>
                {editError && <p className="field__error admin-message--below" role="alert">{editError}</p>}
              </td></tr>
            ) : [
              <tr key={item.id}>
                <td>{item.name} <span className="meta table__slug">{item.slug}</span></td>
                <td className="meta">{posts(item.postCount)}</td>
                <td className="table__actions">
                  <button type="button" className="link" onClick={() => { setEditError(null); setEditing({ id: item.id, name: item.name }); }}>Renomear</button>
                  <button type="button" className="btn-quiet-danger" onClick={() => askRemove(item)}>Apagar</button>
                </td>
              </tr>,
              rowError?.id === item.id && (
                <tr key={`${item.id}-error`}><td colSpan={3} className="table__row-error"><p className="field__error admin-message" role="alert">{rowError.message}</p></td></tr>
              ),
            ])}
          </tbody>
        </table>
      )}

      {list && (adding === null ? (
        <div className="admin-add">
          <button type="button" className="btn-secondary" onClick={() => { setAddError(null); setAdding(""); }}>Adicionar {kind}</button>
        </div>
      ) : (
        <form className="admin-add" onSubmit={(e) => { e.preventDefault(); void add(); }}>
          <div className="inline-form inline-form--add">
            <input className="input" aria-label={`Nova ${kind}`} placeholder={`Nova ${kind}…`} value={adding} autoFocus disabled={busy}
              aria-invalid={!!addError || undefined} onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setAdding(null); }} />
            <button className="btn-primary" aria-busy={busy}>Adicionar</button>
          </div>
          {addError && <p className="field__error admin-message--below" role="alert">{addError}</p>}
        </form>
      ))}

      {removing && (
        <Dialog title={`Apagar a ${kind} “${removing.name}”?`} confirm={`Apagar ${kind}`} busy={busy} error={removeError}
          body={!isCategory && removing.postCount > 0
            ? `Sai ${removing.postCount === 1 ? "do post que a usa" : `dos ${removing.postCount} posts que a usam`}. Os posts não são apagados.`
            : `Não está em nenhum post. Não é possível desfazer.`}
          onConfirm={() => void remove()} onCancel={() => setRemoving(null)} />
      )}
    </section>
  );
}

/** 4.6 · Categories and tags side by side (one column on a phone). Slugs come from the name. */
export function TaxonomyPage() {
  useDocumentTitle("Categorias e tags · admin");
  return (
    <>
      <AdminHead title="Categorias e tags" />
      <div className="taxonomy-grid">
        <TaxonomyList kind="categoria" title="Categorias" />
        <TaxonomyList kind="tag" title="Tags" />
      </div>
    </>
  );
}
