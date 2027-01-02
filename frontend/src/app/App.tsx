import { useEffect } from "react";
import { createBrowserRouter, Outlet, RouterProvider, ScrollRestoration, type RouteObject } from "react-router";
import { GraphBand } from "../components/GraphBand";
import { SiteFooter } from "../components/SiteFooter";
import { SiteHeader } from "../components/SiteHeader";
import { LanguageContext } from "../i18n/language";
import type { Lang } from "../i18n/strings";
import { HomePage } from "../pages/HomePage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { ProjectsPage } from "../pages/ProjectsPage";
import { WritingPage } from "../pages/WritingPage";
import { PaletteProvider } from "../palette/PaletteProvider";

/** The page frame for one language: header, the route's content, graph band and footer. */
function Layout({ lang }: { lang: Lang }) {
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return (
    <LanguageContext.Provider value={lang}>
      <PaletteProvider>
        <div className="page">
          <SiteHeader />
          <main>
            <Outlet />
          </main>
          <GraphBand />
          <SiteFooter />
        </div>
        {/* New pages start at the top; back / forward restore the position. Keyed by path, so
            changing a filter or page on the same list doesn't jump. */}
        <ScrollRestoration getKey={(location) => location.pathname} />
      </PaletteProvider>
    </LanguageContext.Provider>
  );
}

const pages: RouteObject[] = [
  { index: true, element: <HomePage /> },
  { path: "projects", element: <ProjectsPage /> },
  // Detail pages carry the Markdown renderer and syntax colours: load them on demand.
  { path: "projects/:slug", lazy: () => import("../pages/ProjectPage").then((m) => ({ Component: m.ProjectPage })) },
  { path: "writing", element: <WritingPage /> },
  { path: "writing/:slug", lazy: () => import("../pages/PostPage").then((m) => ({ Component: m.PostPage })) },
  { path: "*", element: <NotFoundPage /> },
];

// While a lazily loaded page arrives on the first visit, the frame (header, band, footer)
// is already on screen, with an empty content area.
const router = createBrowserRouter([
  // The admin is its own chunk (editor, CodeMirror), loaded only when /admin is opened.
  { path: "/admin/*", lazy: () => import("../admin/AdminApp").then((m) => ({ Component: m.AdminRoot })), HydrateFallback: () => null },
  { path: "/pt", element: <Layout lang="pt" />, hydrateFallbackElement: <Layout lang="pt" />, children: pages },
  { path: "/", element: <Layout lang="en" />, hydrateFallbackElement: <Layout lang="en" />, children: pages },
]);

export function App() {
  return <RouterProvider router={router} />;
}
