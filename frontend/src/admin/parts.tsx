import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useBlocker } from "react-router";
import type { Lang } from "../i18n/strings";
import { adminApi, describeError, uploadProblem, type DraftState, type SaveState } from "./api";

// Pieces shared by the admin screens (guide sections 22–31). Interface copy is Portuguese only.

export function AdminHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="admin-head">
      <h1 className="admin-head__title">{title}</h1>
      {children && <span className="admin-head__end">{children}</span>}
    </div>
  );
}

export function StatePill({ published }: { published: boolean }) {
  return published
    ? <span className="state-pill state-pill--published">Publicado</span>
    : <span className="state-pill state-pill--draft">Rascunho</span>;
}

/** Original in mono, translations as marks. */
export function LangCell({ lang, translations }: { lang: Lang; translations: Lang[] }) {
  return (
    <span className="table__langs">
      <span className="meta">{lang.toUpperCase()}</span>
      {translations.map((t) => <span key={t} className="lang-mark" title="Tradução">{t.toUpperCase()}</span>)}
    </span>
  );
}

export function InlineRetry({ message, onRetry, retrying }: { message: string; onRetry: () => void; retrying: boolean }) {
  return (
    <div className="inline-error" role="alert">
      <p className="inline-error__text">{message}</p>
      <button type="button" className="btn-secondary" onClick={retrying ? undefined : onRetry} aria-busy={retrying}>Tentar de novo</button>
    </div>
  );
}

// ── 27 · Dialog ─────────────────────────────────────────────────────────
export function Dialog({ title, body, confirm, cancel = "Cancelar", danger = true, busy = false, error, onConfirm, onCancel }: {
  title: string; body: string; confirm: string; cancel?: string; danger?: boolean; busy?: boolean; error?: string | null;
  onConfirm: () => void; onCancel: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onCancel(); };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); previous?.focus(); };
  }, [busy, onCancel]);
  return (
    <div className="dialog-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onCancel(); }}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby={titleId} ref={ref}>
        <h2 className="dialog__title" id={titleId}>{title}</h2>
        <p className="dialog__body">{body}</p>
        {error && <p className="field__error admin-message--block" role="alert">{error}</p>}
        <div className="dialog__actions">
          <button type="button" className="btn-secondary" data-autofocus onClick={onCancel} disabled={busy}>{cancel}</button>
          <button type="button" className={danger ? "btn-danger" : "btn-primary"} aria-busy={busy} onClick={busy ? undefined : onConfirm}>{confirm}</button>
        </div>
      </div>
    </div>
  );
}

// ── 29 · Save bar ───────────────────────────────────────────────────────
const SAVE_TEXT: Record<SaveState, string> = {
  clean: "Sem alterações", dirty: "Alterações por guardar", saving: "A guardar…", saved: "Guardado",
  error: "Não foi possível guardar. Os teus dados continuam aqui.",
};
export function SaveBar({ state, message, dirtyText, children }: { state: SaveState; message?: string | null; dirtyText?: string; children: ReactNode }) {
  const cls = state === "dirty" ? "is-dirty" : state === "saved" ? "is-saved" : state === "error" ? "is-error" : "";
  const text = state === "error" && message ? message : state === "dirty" && dirtyText ? dirtyText : SAVE_TEXT[state];
  return (
    <div className="save-bar">
      <span className={`save-bar__state ${cls}`} role="status">{text}</span>
      <span className="save-bar__actions">{children}</span>
    </div>
  );
}

/**
 * Asks before leaving with unsaved changes: a dialog for links inside the app, the browser's
 * own prompt for closing the tab or reloading.
 */
export function UnsavedGuard({ when }: { when: boolean }) {
  // Navigations the editor starts itself after saving or deleting pass `state.skipGuard`.
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    when && currentLocation.pathname !== nextLocation.pathname && !(nextLocation.state as { skipGuard?: boolean } | null)?.skipGuard);
  useEffect(() => {
    if (!when) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [when]);
  if (blocker.state !== "blocked") return null;
  return (
    <Dialog title="Sair sem guardar?" body="As alterações perdem-se." confirm="Sair sem guardar" cancel="Continuar a editar"
      onConfirm={() => blocker.proceed()} onCancel={() => blocker.reset()} />
  );
}

// ── 26 · Tabs ───────────────────────────────────────────────────────────
export function LangTabs({ original, other, hasTranslation, selected, onSelect }: {
  original: Lang; other: Lang; hasTranslation: boolean; selected: "original" | "translation"; onSelect: (tab: "original" | "translation") => void;
}) {
  return (
    <div className="tabs" role="tablist" aria-label="Versões">
      <button type="button" role="tab" aria-selected={selected === "original"} onClick={() => onSelect("original")}>Original ({original.toUpperCase()})</button>
      <button type="button" role="tab" aria-selected={selected === "translation"} onClick={() => onSelect("translation")}>
        {hasTranslation ? "" : "+ "}Tradução ({other.toUpperCase()})
      </button>
    </div>
  );
}

// ── 24 · Fields ─────────────────────────────────────────────────────────
export function LangField({ value, onChange, error, required, subject }: { value: Lang | null; onChange: (lang: Lang) => void; error?: boolean; required: boolean; subject: string }) {
  const name = useId();
  return (
    <fieldset className="field fieldset">
      <legend className="field__label">Língua original{required && <> <span className="meta">obrigatória</span></>}</legend>
      <div className="choice-row">
        {(["pt", "en"] as const).map((lang) => (
          <label key={lang} className="check">
            <input type="radio" name={name} checked={value === lang} onChange={() => onChange(lang)} /> {lang === "pt" ? "Português" : "English"}
          </label>
        ))}
      </div>
      {error
        ? <span className="field__error">Escolhe a língua em que {subject} está escrito.</span>
        : <span className="field__hint">A língua em que escreves. A outra fica para a tradução.</span>}
    </fieldset>
  );
}

// ── 30 · Chips ──────────────────────────────────────────────────────────
export function TechInput({ items, onChange, invalid }: { items: string[]; onChange: (items: string[]) => void; invalid?: boolean }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const value = draft.trim().replace(/,$/, "").trim();
    if (value && !items.some((i) => i.toLowerCase() === value.toLowerCase())) onChange([...items, value]);
    setDraft("");
  };
  return (
    <div className="chip-input" aria-invalid={invalid || undefined}>
      {items.map((item) => (
        <span key={item} className="chip">{item}
          <button type="button" className="chip__remove" aria-label={`Remover ${item}`} onClick={() => onChange(items.filter((i) => i !== item))}>×</button>
        </span>
      ))}
      <input aria-label="Adicionar tecnologia" placeholder="Adicionar… (Enter)" value={draft}
        onChange={(e) => setDraft(e.target.value)} onBlur={add}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); }
          else if (e.key === "Backspace" && !draft && items.length) onChange(items.slice(0, -1));
        }} />
    </div>
  );
}

// ── 28 · Upload ─────────────────────────────────────────────────────────
export function ImageUpload({ label, value, onChange }: { label: string; value: string | null; onChange: (url: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<{ kind: "idle" } | { kind: "uploading" } | { kind: "error"; message: string }>({ kind: "idle" });
  const [over, setOver] = useState(false);
  const send = async (file: File | undefined) => {
    if (!file) return;
    const problem = uploadProblem(file);
    if (problem) return setState({ kind: "error", message: problem });
    setState({ kind: "uploading" });
    try {
      const { url } = await adminApi.upload(file);
      onChange(url);
      setState({ kind: "idle" });
    } catch (error) {
      setState({ kind: "error", message: describeError(error, "Não foi possível enviar a imagem. Tenta de novo.") });
    }
  };
  const picker = <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" hidden onChange={(e) => { void send(e.target.files?.[0]); e.target.value = ""; }} />;
  return (
    <div className="field field--wide">
      <span className="field__label">{label} <span className="meta">opcional</span></span>
      <div className={`upload${over ? " is-dragover" : ""}`} aria-invalid={state.kind === "error" || undefined}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void send(e.dataTransfer.files[0]); }}>
        {value && state.kind !== "uploading" && <img className="upload__preview" alt="" src={value} />}
        <div className="upload__body">
          {state.kind === "uploading" ? <span>A enviar…</span> : value ? (
            <>
              <span className="upload__name">{value.replace(/^\/api\/uploads\//, "")}</span>
              <span className="upload__actions">
                <button type="button" className="link" onClick={() => input.current?.click()}>Substituir</button>
                <button type="button" className="btn-quiet-danger" onClick={() => onChange(null)}>Remover</button>
              </span>
            </>
          ) : (
            <>
              <span>Arrasta uma imagem ou <button type="button" className="link" onClick={() => input.current?.click()}>escolhe um ficheiro</button></span>
              <span className="meta">PNG, JPG, WebP, GIF, AVIF · até 5 MB</span>
            </>
          )}
          {state.kind === "error" && <span className="field__error">{state.message}</span>}
        </div>
        {picker}
      </div>
    </div>
  );
}

// ── Translation draft (OpenRouter) ───────────────────────────────────────

export function DraftButton({ state, onGenerate, children }: { state: DraftState; onGenerate: () => void; children?: ReactNode }) {
  const hint = state.kind === "generating" ? <span className="field__hint">A traduzir… pode demorar até um minuto num texto longo.</span>
    : state.kind === "error" ? <span className="field__error">{state.message}</span>
    : state.kind === "off" ? <span className="field__hint">A tradução automática está desligada (falta configurar o OpenRouter).</span>
    : <span className="field__hint">Traduz o original como está agora.</span>;
  return (
    <>
      <div className="draft-row">
        <button type="button" className="btn-secondary" aria-busy={state.kind === "generating"} disabled={state.kind === "off"}
          onClick={state.kind === "generating" ? undefined : onGenerate}>Gerar rascunho da tradução</button>
        {children}
        {hint}
      </div>
      {state.kind === "generated" && (
        <p className="draft-banner draft-banner--block" role="status">
          <strong>Rascunho gerado automaticamente</strong> — revê o texto antes de guardar.
        </p>
      )}
    </>
  );
}
