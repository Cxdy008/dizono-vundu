import { useEffect, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate, useRoutes, type RouteObject } from "react-router";
import { adminApi, setUnauthorizedHandler } from "./api";
import { LoginPage } from "./LoginPage";
import { PostEditorPage } from "./PostEditorPage";
import { PostsPage } from "./PostsPage";
import { ProjectEditorPage } from "./ProjectEditorPage";
import { ProjectsPage } from "./ProjectsPage";
import { TaxonomyPage } from "./TaxonomyPage";

// The admin (/admin/…): loaded on demand, in Portuguese only, never linked from the public site.

/** Where to send the user to sign in, remembering the page they were on. */
const loginPath = (from: string, expired: boolean) => `/admin/login?${new URLSearchParams({ next: from, ...(expired ? { expired: "1" } : {}) })}`;

function AdminFrame() {
  const location = useLocation();
  const navigate = useNavigate();
  const [session, setSession] = useState<"checking" | "in" | "out">("checking");

  useEffect(() => {
    document.documentElement.lang = "pt";
    const controller = new AbortController();
    adminApi.me(controller.signal).then(() => setSession("in"), () => { if (!controller.signal.aborted) setSession("out"); });
    return () => controller.abort();
  }, []);

  // Any request answered 401 later means the session ended while working.
  useEffect(() => {
    setUnauthorizedHandler(() => navigate(loginPath(window.location.pathname + window.location.search, true), { replace: true }));
    return () => setUnauthorizedHandler(() => {});
  }, [navigate]);

  if (session === "checking") return null;
  if (session === "out") return <Navigate to={loginPath(location.pathname + location.search, false)} replace />;

  const logout = async () => {
    await adminApi.logout().catch(() => {});
    navigate("/admin/login", { replace: true });
  };

  return (
    <div className="page">
      <header className="admin-header">
        <span className="admin-header__mark"><Link className="wordmark" to="/admin/posts" aria-label="cxdy, admin">cxdy</Link><span className="meta">admin</span></span>
        <nav className="admin-header__nav" aria-label="Admin">
          <NavLink className="nav-link" to="/admin/posts">Posts</NavLink>
          <NavLink className="nav-link" to="/admin/projects">Projetos</NavLink>
          <NavLink className="nav-link" to="/admin/taxonomy">Categorias e tags</NavLink>
        </nav>
        <span className="admin-header__end">
          <a className="link" href="/" target="_blank" rel="noreferrer">Ver site ↗</a>
          <button type="button" className="btn-secondary" onClick={logout}>Sair</button>
        </span>
      </header>
      <main className="admin-main"><Outlet /></main>
    </div>
  );
}

const adminRoutes: RouteObject[] = [
  { path: "login", element: <LoginPage /> },
  {
    element: <AdminFrame />,
    children: [
      { index: true, element: <Navigate to="/admin/posts" replace /> },
      { path: "posts", element: <PostsPage /> },
      { path: "posts/new", element: <PostEditorPage /> },
      { path: "posts/:id", element: <PostEditorPage /> },
      { path: "projects", element: <ProjectsPage /> },
      { path: "projects/new", element: <ProjectEditorPage /> },
      { path: "projects/:id", element: <ProjectEditorPage /> },
      { path: "taxonomy", element: <TaxonomyPage /> },
      { path: "*", element: <Navigate to="/admin/posts" replace /> },
    ],
  },
];

/** Mounted at /admin/* by the app's router, in its own lazily loaded chunk. */
export function AdminRoot() {
  return useRoutes(adminRoutes);
}
