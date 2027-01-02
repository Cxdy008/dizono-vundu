import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { api } from "../api/client";
import { GraphBand } from "../components/GraphBand";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { AdminError, adminApi, describeError, relativeDaysPt } from "./api";

/** The API's status line at the foot of the graph panel: real, from GET /api/health. */
function ApiStatus() {
  const [state, setState] = useState<{ kind: "checking" } | { kind: "up"; ms: number } | { kind: "down" }>({ kind: "checking" });
  useEffect(() => {
    const controller = new AbortController();
    adminApi.health(controller.signal).then((ms) => setState({ kind: "up", ms }), () => { if (!controller.signal.aborted) setState({ kind: "down" }); });
    return () => controller.abort();
  }, []);
  if (state.kind === "checking") return <span className="status status--idle meta">API · a verificar…</span>;
  if (state.kind === "down") return <span className="status status--down meta">API · sem resposta — o login não vai funcionar</span>;
  return <span className="status meta">API · a responder · {state.ms} ms</span>;
}

/** Public information only: nothing private shows before signing in. */
function LastPost() {
  const [when, setWhen] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    api.latestPosts(1, "pt", controller.signal).then((posts) => setWhen(posts[0]?.publishedAt ?? null), () => {});
    return () => controller.abort();
  }, []);
  return when ? <span className="meta">último post publicado · {relativeDaysPt(when)}</span> : null;
}

const minutes = (seconds: number) => Math.max(1, Math.ceil(seconds / 60));

export function LoginPage() {
  useDocumentTitle("Entrar · admin");
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = params.get("next")?.startsWith("/admin") ? params.get("next")! : "/admin/posts";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [lockedMinutes, setLockedMinutes] = useState(0);

  useEffect(() => { document.documentElement.lang = "pt"; }, []);
  // While locked, count the wait down once a minute and unlock at the end.
  useEffect(() => {
    if (!lockedUntil) return;
    const timer = window.setInterval(() => {
      if (Date.now() >= lockedUntil) { setLockedUntil(null); setError(null); } else setLockedMinutes(minutes((lockedUntil - Date.now()) / 1000));
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [lockedUntil]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || lockedUntil) return;
    setBusy(true);
    setError(null);
    try {
      await adminApi.login(email, password);
      navigate(next, { replace: true });
    } catch (e) {
      setBusy(false);
      if (e instanceof AdminError && e.status === 429) {
        const wait = e.retryAfter ?? 900;
        setLockedUntil(Date.now() + wait * 1000);
        setLockedMinutes(minutes(wait));
      } else if (e instanceof AdminError && (e.status === 401 || e.status === 422)) {
        setError("Email ou password errados.");
      } else setError(describeError(e, "Não foi possível entrar. Tenta de novo."));
    }
  };

  const lockedMessage = lockedUntil ? `Demasiadas tentativas. Tenta de novo daqui a ${lockedMinutes} min.` : null;

  return (
    <div className="login">
      <div className="login__side">
        <span className="admin-header__mark"><a className="wordmark" href="/" aria-label="cxdy, site">cxdy</a><span className="meta">admin</span></span>
        <form className="login__form" onSubmit={submit} noValidate>
          <h1 className="login__title">Entrar</h1>
          <p className="login__lede">Posts, projetos e traduções do cxdy.me.</p>
          {params.get("expired") && !error && !lockedMessage && (
            <p className="draft-banner admin-message" role="status"><strong>A sessão terminou.</strong> Entra de novo para continuar onde estavas.</p>
          )}
          <label className="field"><span className="field__label">Email</span>
            <input className="input" type="email" autoComplete="username" required value={email} disabled={busy} onChange={(e) => setEmail(e.target.value)} autoFocus />
          </label>
          <label className="field"><span className="field__label">Password</span>
            <input className="input" type="password" autoComplete="current-password" required value={password} disabled={busy} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {(lockedMessage ?? error) && <p className="field__error admin-message" role="alert">{lockedMessage ?? error}</p>}
          <button className="btn-primary" aria-busy={busy} disabled={!!lockedUntil}>Entrar</button>
        </form>
        <div className="login__foot"><Link className="link link--meta" to="/">← voltar ao site</Link><span className="meta">sessão de 7 dias</span></div>
      </div>
      <aside className="login__panel">
        <GraphBand />
        <div className="login__log"><ApiStatus /><LastPost /></div>
      </aside>
    </div>
  );
}
