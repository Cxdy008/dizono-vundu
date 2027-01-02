import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import type { ProjectDetail } from "../api/types";
import { useResource } from "../api/useResource";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import type { Lang } from "../i18n/strings";
import { AdminError, adminApi, describeError, draftError, LANG_NAME, otherLang, saveShown, slugify, type DraftState, type ProjectInput, type ProjectTranslation, type SaveResult } from "./api";
import { AdminHead, Dialog, DraftButton, ImageUpload, LangField, LangTabs, SaveBar, TechInput, UnsavedGuard } from "./parts";
import { EditorSkeleton, TextField } from "./PostEditorPage";

type Form = {
  title: string; slug: string; description: string; content: string; technologies: string[]; githubUrl: string;
  deployUrl: string; imageUrl: string | null; lang: Lang | null; featured: boolean; order: string;
};
type Tr = { title: string; description: string; content: string };
type Errors = Partial<Record<"title" | "slug" | "description" | "technologies" | "githubUrl" | "deployUrl" | "lang" | "order", string>>;

const EMPTY: Form = { title: "", slug: "", description: "", content: "", technologies: [], githubUrl: "", deployUrl: "", imageUrl: null, lang: null, featured: false, order: "" };
const EMPTY_TR: Tr = { title: "", description: "", content: "" };
const fromProject = (p: ProjectDetail): Form => ({
  title: p.title, slug: p.slug, description: p.description, content: p.content ?? "", technologies: p.technologies,
  githubUrl: p.githubUrl, deployUrl: p.deployUrl ?? "", imageUrl: p.imageUrl, lang: p.lang, featured: p.featured, order: p.order === null ? "" : String(p.order),
});
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const isUrl = (value: string) => { try { return ["http:", "https:"].includes(new URL(value).protocol); } catch { return false; } };

/** 4.5 · Loads the project (or nothing, for a new one), then shows the form already filled. */
export function ProjectEditorPage() {
  const { id } = useParams();
  const loaded = useResource(async (signal) => (id ? Promise.all([adminApi.project(id, signal), adminApi.projectTranslations(id, signal)]) : null), [id]);
  useDocumentTitle(`${id ? "Projeto" : "Novo projeto"} · admin`);
  if (loaded.state.status === "error") {
    return (
      <div className="full-state">
        <h1 className="full-state__title">{loaded.state.notFound ? "Este projeto não existe." : "Não foi possível abrir este projeto."}</h1>
        <p className="full-state__body">{loaded.state.notFound ? "Pode ter sido apagado. Os outros continuam na lista." : "O servidor não respondeu como esperado."}</p>
        <div className="full-state__actions">
          {loaded.state.notFound ? <Link className="link" to="/admin/projects">Voltar aos projetos</Link>
            : <button type="button" className="btn-secondary" aria-busy={loaded.retrying} onClick={loaded.retry}>Tentar de novo</button>}
        </div>
      </div>
    );
  }
  if (loaded.state.status === "loading" || (id && !loaded.state.data) || (loaded.state.data && loaded.state.data[0].id !== id)) {
    return <EditorSkeleton back={{ to: "/admin/projects", label: "← todos os projetos" }} />;
  }
  const data = loaded.state.data;
  return <ProjectForm key={id ?? "new"} initial={data?.[0] ?? null} translations={data?.[1] ?? []} />;
}

/** The form: technologies as chips, image, optional write-up; the translation tab covers description (and optionally title and write-up). */
function ProjectForm({ initial, translations }: { initial: ProjectDetail | null; translations: ProjectTranslation[] }) {
  const navigate = useNavigate();
  const isNew = !initial;
  const id = initial?.id;
  const initialTr = (() => {
    const t = initial && translations.find((x) => x.lang !== initial.lang);
    return t ? { title: t.title ?? "", description: t.description, content: t.content ?? "" } : null;
  })();

  const [project, setProject] = useState<ProjectDetail | null>(initial);
  const [form, setForm] = useState<Form>(initial ? fromProject(initial) : EMPTY);
  const [saved, setSaved] = useState<Form>(initial ? fromProject(initial) : EMPTY);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [errors, setErrors] = useState<Errors>({});
  const [save, setSave] = useState<SaveResult>({ state: "idle" });
  const [tab, setTab] = useState<"original" | "translation">("original");
  const [tr, setTr] = useState<Tr>(initialTr ?? EMPTY_TR);
  const [trSaved, setTrSaved] = useState<Tr | null>(initialTr);
  const [trSave, setTrSave] = useState<SaveResult>({ state: "idle" });
  const [draft, setDraft] = useState<DraftState>({ kind: "idle" });
  const [dialog, setDialog] = useState<null | "delete" | "replace" | "deleteTranslation">(null);
  const [dialogBusy, setDialogBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  useDocumentTitle(`${project?.title ?? "Novo projeto"} · admin`);

  const dirty = !same(form, saved);
  const trDirty = !same(tr, trSaved ?? EMPTY_TR);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((f) => ({ ...f, [key]: value, ...(key === "title" && !slugTouched ? { slug: slugify(String(value)) } : {}) }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const persist = useCallback(async () => {
    const e: Errors = {};
    if (!form.title.trim()) e.title = "O projeto precisa de um título.";
    if (!form.slug.trim()) e.slug = "O projeto precisa de um slug.";
    if (!form.lang) e.lang = "lang";
    if (!form.description.trim()) e.description = "Escreve uma descrição curta: aparece nas listas.";
    if (!form.technologies.length) e.technologies = "Junta pelo menos uma tecnologia.";
    if (!isUrl(form.githubUrl)) e.githubUrl = "Um endereço completo, a começar por https://.";
    if (form.deployUrl && !isUrl(form.deployUrl)) e.deployUrl = "Um endereço completo, a começar por https://.";
    if (form.order && !/^-?\d+$/.test(form.order)) e.order = "Um número inteiro.";
    setErrors(e);
    if (Object.keys(e).length) { setSave({ state: "error", message: "Há campos por corrigir." }); return; }
    setSave({ state: "saving" });
    const input: ProjectInput = {
      title: form.title, slug: slugify(form.slug) || form.slug, description: form.description, content: form.content.trim() ? form.content : null,
      technologies: form.technologies, githubUrl: form.githubUrl, deployUrl: form.deployUrl || null, imageUrl: form.imageUrl,
      lang: form.lang!, featured: form.featured, order: form.order ? Number(form.order) : null,
    };
    try {
      const result = isNew ? await adminApi.createProject(input) : await adminApi.updateProject(id!, input);
      const next = fromProject(result);
      setProject(result); setForm(next); setSaved(next); setSave({ state: "saved" });
      if (isNew) navigate(`/admin/projects/${result.id}`, { replace: true, state: { skipGuard: true } });
    } catch (error) {
      if (error instanceof AdminError && error.status === 409 && /slug|conflicts/i.test(error.message)) {
        setErrors({ slug: "Já existe um projeto com este slug. Escolhe outro." });
        setSave({ state: "error", message: "O slug já está a ser usado." });
      } else if (error instanceof AdminError && error.status === 409 && /translation/i.test(error.message)) {
        setSave({ state: "error", message: `Já existe uma tradução em ${LANG_NAME[form.lang!]}. Apaga-a antes de tornares o ${LANG_NAME[form.lang!]} a língua original.` });
      } else setSave({ state: "error", message: describeError(error, "Não foi possível guardar. Os teus dados continuam aqui.") });
    }
  }, [form, id, isNew, navigate]);

  const persistTranslation = useCallback(async () => {
    if (!project) return;
    if (!tr.description.trim()) { setTrSave({ state: "error", message: "A tradução precisa pelo menos da descrição." }); return; }
    setTrSave({ state: "saving" });
    try {
      const row = await adminApi.putProjectTranslation(project.id, otherLang(project.lang), {
        title: tr.title.trim() || null, description: tr.description, content: tr.content.trim() ? tr.content : null,
      });
      const value = { title: row.title ?? "", description: row.description, content: row.content ?? "" };
      setTr(value); setTrSaved(value); setTrSave({ state: "saved" }); setDraft({ kind: "idle" });
    } catch (error) {
      setTrSave({ state: "error", message: describeError(error, "Não foi possível guardar a tradução. O texto continua aqui.") });
    }
  }, [project, tr]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); void (tab === "translation" ? persistTranslation() : persist()); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tab, persist, persistTranslation]);

  const generate = async (confirmed = false) => {
    if (!project) return;
    if (!confirmed && (tr.title || tr.description || tr.content)) { setDialog("replace"); return; }
    setDialog(null);
    setDraft({ kind: "generating" });
    try {
      const result = await adminApi.translate(project.lang, otherLang(project.lang), { title: form.title, description: form.description, content: form.content });
      setTr({ title: result.title ?? "", description: result.description ?? "", content: result.content ?? "" });
      setDraft({ kind: "generated" });
    } catch (error) { setDraft(draftError(error)); }
  };

  const runDialog = async () => {
    if (!project) return;
    setDialogBusy(true); setDialogError(null);
    try {
      if (dialog === "delete") { await adminApi.deleteProject(project.id); navigate("/admin/projects", { replace: true, state: { skipGuard: true } }); return; }
      if (dialog === "deleteTranslation") {
        await adminApi.deleteProjectTranslation(project.id, otherLang(project.lang));
        setTr(EMPTY_TR); setTrSaved(null); setTrSave({ state: "idle" }); setDialog(null);
      }
    } catch (error) { setDialogError(describeError(error, "Não foi possível concluir. Tenta de novo.")); }
    finally { setDialogBusy(false); }
  };

  const original = project?.lang ?? form.lang ?? "pt";
  const other = otherLang(original);
  const sitePath = project ? `${project.lang === "pt" ? "/pt" : ""}/projects/${project.slug}` : "";

  return (
    <>
      <UnsavedGuard when={dirty || trDirty} />
      <Link className="link link--meta admin-back" to="/admin/projects">← todos os projetos</Link>
      <div>
        <AdminHead title={isNew ? "Novo projeto" : project!.title}>{project?.featured && <span className="state-pill state-pill--neutral">Destaque</span>}</AdminHead>
      </div>
      {project && <LangTabs original={original} other={other} hasTranslation={!!trSaved} selected={tab} onSelect={setTab} />}

      {tab === "original" ? (
        <>
          <form className="form-grid" onSubmit={(e) => { e.preventDefault(); void persist(); }}>
            <label className="field field--wide"><span className="field__label">Título</span>
              <input className="input" value={form.title} placeholder="Nome do projeto" aria-invalid={!!errors.title || undefined} onChange={(e) => set("title", e.target.value)} />
              {errors.title && <span className="field__error">{errors.title}</span>}
            </label>
            <label className="field"><span className="field__label">Slug</span>
              <input className="input input--mono" value={form.slug} aria-invalid={!!errors.slug || undefined}
                onChange={(e) => { setSlugTouched(true); set("slug", e.target.value); }} onBlur={() => set("slug", slugify(form.slug))} />
              {errors.slug ? <span className="field__error">{errors.slug}</span>
                : <span className="field__hint">cxdy.me{original === "pt" ? "/pt" : ""}/projects/<span className="code">{form.slug || "…"}</span></span>}
            </label>
            <LangField value={form.lang} onChange={(lang) => set("lang", lang)} error={!!errors.lang} required={isNew} subject="o projeto" />
            <label className="field field--wide"><span className="field__label">Descrição <span className="meta">1 a 3 frases, aparece nas listas</span></span>
              <textarea className="textarea" rows={2} value={form.description} aria-invalid={!!errors.description || undefined} onChange={(e) => set("description", e.target.value)} />
              {errors.description && <span className="field__error">{errors.description}</span>}
            </label>
            <div className="field field--wide"><span className="field__label">Tecnologias</span>
              <TechInput items={form.technologies} onChange={(items) => set("technologies", items)} invalid={!!errors.technologies} />
              {errors.technologies && <span className="field__error">{errors.technologies}</span>}
            </div>
            <label className="field"><span className="field__label">GitHub</span>
              <input className="input input--mono" value={form.githubUrl} placeholder="https://github.com/…" aria-invalid={!!errors.githubUrl || undefined} onChange={(e) => set("githubUrl", e.target.value.trim())} />
              {errors.githubUrl && <span className="field__error">{errors.githubUrl}</span>}
            </label>
            <label className="field"><span className="field__label">Site <span className="meta">opcional</span></span>
              <input className="input input--mono" value={form.deployUrl} placeholder="https://…" aria-invalid={!!errors.deployUrl || undefined} onChange={(e) => set("deployUrl", e.target.value.trim())} />
              {errors.deployUrl && <span className="field__error">{errors.deployUrl}</span>}
            </label>
            <div className="field"><span className="field__label">Na home</span>
              <div className="choice-row"><label className="check"><input type="checkbox" checked={form.featured} onChange={(e) => set("featured", e.target.checked)} /> Em destaque</label></div>
            </div>
            <label className="field"><span className="field__label">Ordem <span className="meta">opcional</span></span>
              <input className="input input--narrow" inputMode="numeric" value={form.order} aria-invalid={!!errors.order || undefined} onChange={(e) => set("order", e.target.value.trim())} />
              {errors.order && <span className="field__error">{errors.order}</span>}
            </label>
            <ImageUpload label="Imagem" value={form.imageUrl} onChange={(url) => set("imageUrl", url)} />
            <TextField label="Texto longo (opcional · o problema, as decisões, o que mudarias)" value={form.content} onChange={(v) => set("content", v)}
              placeholder="Opcional. O problema, as decisões, o que mudarias." />
          </form>
          <SaveBar state={saveShown(save, dirty)} message={save.message}>
            {project && <button type="button" className="btn-quiet-danger" onClick={() => { setDialogError(null); setDialog("delete"); }}>Apagar</button>}
            {project && <a className="link" href={sitePath} target="_blank" rel="noreferrer">Ver no site ↗</a>}
            <button type="button" className="btn-primary" aria-busy={save.state === "saving"} onClick={() => void persist()}>Guardar</button>
          </SaveBar>
        </>
      ) : (
        <>
          <DraftButton state={draft} onGenerate={() => void generate()}>
            {trSaved && <button type="button" className="btn-quiet-danger" onClick={() => { setDialogError(null); setDialog("deleteTranslation"); }}>Apagar tradução</button>}
          </DraftButton>
          <form className="form-grid" onSubmit={(e) => { e.preventDefault(); void persistTranslation(); }}>
            <label className="field field--wide"><span className="field__label">Título ({other.toUpperCase()}) <span className="meta">opcional</span></span>
              <input className="input" lang={other} value={tr.title} placeholder={form.title} onChange={(e) => setTr({ ...tr, title: e.target.value })} />
              <span className="field__hint">Vazio: fica o título original.</span>
            </label>
            <label className="field field--wide"><span className="field__label">Descrição ({other.toUpperCase()})</span>
              <textarea className="textarea" rows={2} lang={other} value={tr.description} onChange={(e) => setTr({ ...tr, description: e.target.value })} />
            </label>
            <TextField label={`Texto longo (${other.toUpperCase()}, opcional)`} value={tr.content} onChange={(v) => setTr((t) => ({ ...t, content: v }))}
              placeholder={`Vazio: o site mostra o texto original (${original.toUpperCase()}), com a nota “só em ${LANG_NAME[original]}”.`} />
          </form>
          <SaveBar state={saveShown(trSave, trDirty)} message={trSave.message} dirtyText="Tradução por guardar">
            <button type="button" className="btn-primary" aria-busy={trSave.state === "saving"} onClick={() => void persistTranslation()}>Guardar tradução</button>
          </SaveBar>
        </>
      )}

      {dialog === "delete" && project && (
        <Dialog title={`Apagar “${project.title}”?`} confirm="Apagar projeto" busy={dialogBusy} error={dialogError}
          body={`O projeto${trSaved ? ` e a tradução em ${LANG_NAME[other]}` : ""} ${trSaved ? "são apagados" : "é apagado"} de vez. Não é possível desfazer.`}
          onConfirm={() => void runDialog()} onCancel={() => setDialog(null)} />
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
