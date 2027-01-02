import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import type { PostDetail } from "../api/types";
import { useResource } from "../api/useResource";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import type { Lang } from "../i18n/strings";
import { AdminError, adminApi, describeError, draftError, formatDatePt, LANG_NAME, otherLang, saveShown, slugify, uploadProblem, wordStats, type Counted, type DraftState, type PostInput, type PostTranslation, type SaveResult } from "./api";
import { MarkdownEditor, type MarkdownEditorHandle } from "./MarkdownEditor";
import { AdminHead, Dialog, DraftButton, ImageUpload, LangField, LangTabs, SaveBar, StatePill, UnsavedGuard } from "./parts";
import type { Category, Tag } from "../api/types";

type Form = { title: string; slug: string; summary: string; content: string; categoryId: string; lang: Lang | null; tagIds: string[]; coverImage: string | null };
type Tr = { title: string; summary: string; content: string };
type Errors = Partial<Record<"title" | "slug" | "summary" | "content" | "categoryId" | "lang", string>>;

const EMPTY: Form = { title: "", slug: "", summary: "", content: "", categoryId: "", lang: null, tagIds: [], coverImage: null };
const EMPTY_TR: Tr = { title: "", summary: "", content: "" };
const fromPost = (p: PostDetail): Form => ({
  title: p.title, slug: p.slug, summary: p.summary, content: p.content, categoryId: p.category?.id ?? "",
  lang: p.lang, tagIds: p.tags.map((t) => t.tag.id).sort(), coverImage: p.coverImage,
});
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const PLACEHOLDER = "Escreve em Markdown. ## para um título, **negrito**, ``` para código.";

/** The text editor with its toolbar (insert image, word count). */
export function TextField({ label, value, onChange, error, placeholder = PLACEHOLDER }: { label: string; value: string; onChange: (v: string) => void; error?: string; placeholder?: string }) {
  const editor = useRef<MarkdownEditorHandle>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  return (
    <div className="field field--wide">
      <span className="field__label">{label}</span>
      <div className="md-toolbar">
        <button type="button" className="btn-secondary" onClick={() => picker.current?.click()}>Inserir imagem</button>
        <span>Markdown · a linha onde estás mostra os símbolos</span>
        <span className="md-toolbar__end meta">{wordStats(value)}</span>
        <input ref={picker} type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif,image/avif" onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) editor.current?.insertImage(file);
        }} />
      </div>
      <MarkdownEditor ref={editor} value={value} onChange={onChange} label={label} placeholder={placeholder} invalid={!!error}
        onUpload={async (file) => {
          setUploadError(null);
          const problem = uploadProblem(file);
          if (problem) throw new Error(problem);
          try { return (await adminApi.upload(file)).url; } catch (e) { throw new Error(describeError(e, "Não foi possível enviar a imagem. Tenta de novo."), { cause: e }); }
        }}
        onUploadError={setUploadError} />
      {(error ?? uploadError) && <span className="field__error">{error ?? uploadError}</span>}
    </div>
  );
}

export function EditorSkeleton({ back }: { back: { to: string; label: string } }) {
  return (
    <>
      <Link className="link link--meta admin-back" to={back.to}>{back.label}</Link>
      <div className="admin-head"><span className="skeleton skeleton--title editor-skeleton__title" /></div>
      <div className="form-grid" aria-busy="true">
        {[true, false, false, true, true].map((wide, i) => (
          <div key={i} className={`field${wide ? " field--wide" : ""}`}>
            <span className="skeleton skeleton--meta" style={{ width: 80 }} /><span className="skeleton editor-skeleton__field" />
          </div>
        ))}
        <div className="field field--wide"><span className="skeleton editor-skeleton__text" /></div>
      </div>
    </>
  );
}

/** 4.3 · Loads the post (or nothing, for a new one), then shows the form already filled. */
export function PostEditorPage() {
  const { id } = useParams();
  const categories = useResource((signal) => adminApi.categories(signal));
  const tags = useResource((signal) => adminApi.tags(signal));
  const loaded = useResource(async (signal) => (id ? Promise.all([adminApi.post(id, signal), adminApi.postTranslations(id, signal)]) : null), [id]);
  useDocumentTitle(`${id ? "Post" : "Novo post"} · admin`);

  if (loaded.state.status === "error") {
    if (loaded.state.notFound) return (
      <div className="full-state">
        <h1 className="full-state__title">Este post não existe.</h1>
        <p className="full-state__body">Pode ter sido apagado. Os outros posts continuam na lista.</p>
        <div className="full-state__actions"><Link className="link" to="/admin/posts">Voltar aos posts</Link></div>
      </div>
    );
    return (
      <div className="full-state">
        <h1 className="full-state__title">Não foi possível abrir este post.</h1>
        <p className="full-state__body">O servidor não respondeu como esperado.</p>
        <div className="full-state__actions"><button type="button" className="btn-secondary" aria-busy={loaded.retrying} onClick={loaded.retry}>Tentar de novo</button></div>
      </div>
    );
  }
  if (loaded.state.status === "loading" || (id && !loaded.state.data) || (loaded.state.data && loaded.state.data[0].id !== id)) {
    return <EditorSkeleton back={{ to: "/admin/posts", label: "← todos os posts" }} />;
  }
  const data = loaded.state.data;
  return (
    <PostForm key={id ?? "new"} initial={data?.[0] ?? null} translations={data?.[1] ?? []}
      categories={categories.state.status === "ok" ? categories.state.data : null}
      tags={tags.state.status === "ok" ? tags.state.data : []} />
  );
}

/** The form: original and translation tabs, live-preview text, sticky save bar. */
function PostForm({ initial, translations, categories, tags }: { initial: PostDetail | null; translations: PostTranslation[]; categories: Counted<Category>[] | null; tags: Counted<Tag>[] }) {
  const navigate = useNavigate();
  const isNew = !initial;
  const id = initial?.id;
  const initialTr = (() => {
    const t = initial && translations.find((x) => x.lang !== initial.lang);
    return t ? { title: t.title, summary: t.summary, content: t.content } : null;
  })();

  const [post, setPost] = useState<PostDetail | null>(initial);
  const [form, setForm] = useState<Form>(initial ? fromPost(initial) : EMPTY);
  const [saved, setSaved] = useState<Form>(initial ? fromPost(initial) : EMPTY);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [errors, setErrors] = useState<Errors>({});
  const [save, setSave] = useState<SaveResult>({ state: "idle" });
  const [tab, setTab] = useState<"original" | "translation">("original");
  const [tr, setTr] = useState<Tr>(initialTr ?? EMPTY_TR);
  const [trSaved, setTrSaved] = useState<Tr | null>(initialTr);
  const [trSave, setTrSave] = useState<SaveResult>({ state: "idle" });
  const [draft, setDraft] = useState<DraftState>({ kind: "idle" });
  const [dialog, setDialog] = useState<null | "delete" | "unpublish" | "replace" | "deleteTranslation">(null);
  const [dialogBusy, setDialogBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  useDocumentTitle(`${post?.title ?? "Novo post"} · admin`);

  const dirty = !same(form, saved);
  const trDirty = !same(tr, trSaved ?? EMPTY_TR);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((f) => ({ ...f, [key]: value, ...(key === "title" && !slugTouched ? { slug: slugify(String(value)) } : {}) }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const validate = (): Errors => {
    const e: Errors = {};
    if (!form.title.trim()) e.title = "O post precisa de um título.";
    if (!form.slug.trim()) e.slug = "O post precisa de um slug.";
    if (!form.categoryId) e.categoryId = "Escolhe uma categoria.";
    if (!form.lang) e.lang = "lang";
    if (!form.summary.trim()) e.summary = "Escreve um resumo curto: aparece nas listas.";
    if (!form.content.trim()) e.content = "O post ainda não tem texto.";
    return e;
  };

  const persist = useCallback(async (extra: Partial<PostInput> = {}) => {
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) { setSave({ state: "error", message: "Há campos por preencher." }); return false; }
    setSave({ state: "saving" });
    const input: PostInput = { ...form, lang: form.lang!, slug: slugify(form.slug) || form.slug, ...extra };
    try {
      const result = isNew ? await adminApi.createPost({ ...input, published: false }) : await adminApi.updatePost(id!, input);
      const next = fromPost(result);
      setPost(result); setForm(next); setSaved(next); setSave({ state: "saved" });
      if (isNew) navigate(`/admin/posts/${result.id}`, { replace: true, state: { skipGuard: true } });
      return true;
    } catch (error) {
      if (error instanceof AdminError && error.status === 409 && /slug/i.test(error.message)) {
        setErrors({ slug: "Já existe um post com este slug. Escolhe outro." });
        setSave({ state: "error", message: "O slug já está a ser usado." });
      } else if (error instanceof AdminError && error.status === 409 && /translation/i.test(error.message)) {
        setErrors({ lang: "lang" });
        setSave({ state: "error", message: `Já existe uma tradução em ${LANG_NAME[form.lang!]}. Apaga-a antes de tornares o ${LANG_NAME[form.lang!]} a língua original.` });
      } else setSave({ state: "error", message: describeError(error, "Não foi possível guardar. Os teus dados continuam aqui.") });
      return false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, id, isNew]);

  const persistTranslation = useCallback(async () => {
    if (!post) return;
    if (!tr.title.trim() || !tr.summary.trim() || !tr.content.trim()) {
      setTrSave({ state: "error", message: "A tradução precisa de título, resumo e texto." }); return;
    }
    setTrSave({ state: "saving" });
    try {
      const row = await adminApi.putPostTranslation(post.id, otherLang(post.lang), tr);
      const value = { title: row.title, summary: row.summary, content: row.content };
      setTr(value); setTrSaved(value); setTrSave({ state: "saved" }); setDraft({ kind: "idle" });
    } catch (error) {
      setTrSave({ state: "error", message: describeError(error, "Não foi possível guardar a tradução. O texto continua aqui.") });
    }
  }, [post, tr]);

  // ⌘S / Ctrl+S saves the tab in view.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (tab === "translation") void persistTranslation(); else void persist();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tab, persist, persistTranslation]);

  const generate = async (confirmed = false) => {
    if (!post) return;
    if (!confirmed && (tr.title || tr.summary || tr.content)) { setDialog("replace"); return; }
    setDialog(null);
    setDraft({ kind: "generating" });
    try {
      const result = await adminApi.translate(post.lang, otherLang(post.lang), { title: form.title, summary: form.summary, content: form.content });
      setTr({ title: result.title ?? "", summary: result.summary ?? "", content: result.content ?? "" });
      setDraft({ kind: "generated" });
    } catch (error) { setDraft(draftError(error)); }
  };

  const runDialog = async () => {
    if (!post) return;
    setDialogBusy(true); setDialogError(null);
    try {
      if (dialog === "delete") { await adminApi.deletePost(post.id); navigate("/admin/posts", { replace: true, state: { skipGuard: true } }); return; }
      if (dialog === "unpublish") { if (await persist({ published: false })) setDialog(null); }
      if (dialog === "deleteTranslation") {
        await adminApi.deletePostTranslation(post.id, otherLang(post.lang));
        setTr(EMPTY_TR); setTrSaved(null); setTrSave({ state: "idle" }); setDialog(null);
      }
    } catch (error) {
      setDialogError(describeError(error, "Não foi possível concluir. Tenta de novo."));
    } finally { setDialogBusy(false); }
  };

  const original = post?.lang ?? form.lang ?? "pt";
  const other = otherLang(original);
  const previewPath = post ? `${post.lang === "pt" ? "/pt" : ""}/writing/${post.slug}` : "";
  const catList = categories ?? [];
  const tagList = tags;

  return (
    <>
      <UnsavedGuard when={dirty || trDirty} />
      <Link className="link link--meta admin-back" to="/admin/posts">← todos os posts</Link>
      <div>
        <AdminHead title={isNew ? "Novo post" : post!.title}>
          <StatePill published={!!post?.published} />
          {post?.published && <span className="meta">{formatDatePt(post.publishedAt)}</span>}
        </AdminHead>
      </div>

      {post && <LangTabs original={original} other={other} hasTranslation={!!trSaved} selected={tab} onSelect={setTab} />}

      {tab === "original" ? (
        <>
          <form className="form-grid" onSubmit={(e) => { e.preventDefault(); void persist(); }}>
            <label className="field field--wide"><span className="field__label">Título</span>
              <input className="input" value={form.title} placeholder="Título do post" aria-invalid={!!errors.title || undefined} onChange={(e) => set("title", e.target.value)} />
              {errors.title && <span className="field__error">{errors.title}</span>}
            </label>
            <label className="field"><span className="field__label">Slug</span>
              <input className="input input--mono" value={form.slug} aria-invalid={!!errors.slug || undefined}
                onChange={(e) => { setSlugTouched(true); set("slug", e.target.value); }} onBlur={() => set("slug", slugify(form.slug))} />
              {errors.slug ? <span className="field__error">{errors.slug}</span>
                : <span className="field__hint">cxdy.me{original === "pt" ? "/pt" : ""}/writing/<span className="code">{form.slug || "…"}</span></span>}
            </label>
            <label className="field"><span className="field__label">Categoria</span>
              <select className="select" value={form.categoryId} aria-invalid={!!errors.categoryId || undefined} onChange={(e) => set("categoryId", e.target.value)}>
                <option value="" disabled>{categories ? "Escolhe…" : "A carregar…"}</option>
                {catList.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {errors.categoryId && <span className="field__error">{errors.categoryId}</span>}
            </label>
            <LangField value={form.lang} onChange={(lang) => set("lang", lang)} error={!!errors.lang} required={isNew} subject="o post" />
            <label className="field field--wide"><span className="field__label">Resumo <span className="meta">aparece nas listas</span></span>
              <textarea className="textarea" rows={2} placeholder="Uma ou duas frases." value={form.summary} aria-invalid={!!errors.summary || undefined} onChange={(e) => set("summary", e.target.value)} />
              {errors.summary && <span className="field__error">{errors.summary}</span>}
            </label>
            <div className="field field--wide"><span className="field__label">Tags</span>
              {tagList.length ? (
                <ul className="chips">
                  {tagList.map((t) => {
                    const on = form.tagIds.includes(t.id);
                    return <li key={t.id}><button type="button" className="chip" aria-pressed={on} onClick={() => set("tagIds", (on ? form.tagIds.filter((x) => x !== t.id) : [...form.tagIds, t.id]).sort())}>#{t.slug}</button></li>;
                  })}
                </ul>
              ) : <span className="field__hint">Ainda não há tags. <Link className="link" to="/admin/taxonomy">Criar tags</Link></span>}
            </div>
            <ImageUpload label="Capa" value={form.coverImage} onChange={(url) => set("coverImage", url)} />
            <TextField label="Texto" value={form.content} onChange={(v) => set("content", v)} error={errors.content} />
          </form>
          <SaveBar state={saveShown(save, dirty)} message={save.message}>
            {post && <button type="button" className="btn-quiet-danger" onClick={() => { setDialogError(null); setDialog("delete"); }}>Apagar</button>}
            {post && <a className="link" href={previewPath} target="_blank" rel="noreferrer">Pré-visualizar no site ↗</a>}
            {post && (post.published
              ? <button type="button" className="btn-secondary" onClick={() => { setDialogError(null); setDialog("unpublish"); }}>Despublicar</button>
              : <button type="button" className="btn-secondary" onClick={() => void persist({ published: true })}>Publicar</button>)}
            <button type="button" className="btn-primary" aria-busy={save.state === "saving"} onClick={() => void persist()}>Guardar</button>
          </SaveBar>
        </>
      ) : (
        <>
          <DraftButton state={draft} onGenerate={() => void generate()}>
            {trSaved && <button type="button" className="btn-quiet-danger" onClick={() => { setDialogError(null); setDialog("deleteTranslation"); }}>Apagar tradução</button>}
          </DraftButton>
          <form className="form-grid" onSubmit={(e) => { e.preventDefault(); void persistTranslation(); }}>
            <label className="field field--wide"><span className="field__label">Título ({other.toUpperCase()})</span>
              <input className="input" lang={other} value={tr.title} placeholder={form.title} onChange={(e) => setTr({ ...tr, title: e.target.value })} />
            </label>
            <label className="field field--wide"><span className="field__label">Resumo ({other.toUpperCase()})</span>
              <textarea className="textarea" rows={2} lang={other} value={tr.summary} placeholder={form.summary} onChange={(e) => setTr({ ...tr, summary: e.target.value })} />
            </label>
            <TextField label={`Texto (${other.toUpperCase()})`} value={tr.content} onChange={(v) => setTr((t) => ({ ...t, content: v }))}
              placeholder={`Sem tradução: o site em ${LANG_NAME[other]} mostra o original, com uma nota.`} />
          </form>
          <SaveBar state={saveShown(trSave, trDirty)} message={trSave.message} dirtyText="Tradução por guardar">
            <button type="button" className="btn-primary" aria-busy={trSave.state === "saving"} onClick={() => void persistTranslation()}>Guardar tradução</button>
          </SaveBar>
        </>
      )}

      {dialog === "delete" && post && (
        <Dialog title={`Apagar “${post.title}”?`} confirm="Apagar post" busy={dialogBusy} error={dialogError}
          body={`O post${trSaved ? ` e a tradução em ${LANG_NAME[other]}` : ""} ${trSaved ? "são apagados" : "é apagado"} de vez. Não é possível desfazer.`}
          onConfirm={() => void runDialog()} onCancel={() => setDialog(null)} />
      )}
      {dialog === "unpublish" && (
        <Dialog title="Despublicar este post?" body="Deixa de aparecer no site e nas listas. Continua guardado como rascunho." confirm="Despublicar"
          busy={dialogBusy} error={dialogError} onConfirm={() => void runDialog()} onCancel={() => setDialog(null)} />
      )}
      {dialog === "deleteTranslation" && (
        <Dialog title={`Apagar a tradução em ${LANG_NAME[other]}?`} body={`O site em ${LANG_NAME[other]} passa a mostrar o original, com uma nota. Não é possível desfazer.`}
          confirm="Apagar tradução" busy={dialogBusy} error={dialogError} onConfirm={() => void runDialog()} onCancel={() => setDialog(null)} />
      )}
      {dialog === "replace" && (
        <Dialog title="Substituir a tradução atual?" confirm="Substituir" onConfirm={() => void generate(true)} onCancel={() => setDialog(null)}
          body={`O rascunho gerado ocupa o lugar do texto que já está na tradução (${other.toUpperCase()}). Só fica guardado quando carregares em Guardar tradução.`} />
      )}
    </>
  );
}
