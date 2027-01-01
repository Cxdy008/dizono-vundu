import { useEffect } from "react";
import { BrowserRouter, Outlet, Route, Routes } from "react-router";
import { GraphBand } from "../components/GraphBand";
import { SiteFooter } from "../components/SiteFooter";
import { SiteHeader } from "../components/SiteHeader";
import { LanguageContext } from "../i18n/language";
import { STRINGS, type Lang } from "../i18n/strings";
import { HomePage } from "../pages/HomePage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { PaletteProvider } from "../palette/PaletteProvider";

/** The page frame for one language: header, the route's content, graph band and footer. */
function Layout({ lang }: { lang: Lang }) {
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = STRINGS[lang].htmlTitle;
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
      </PaletteProvider>
    </LanguageContext.Provider>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/pt" element={<Layout lang="pt" />}>
          <Route index element={<HomePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        <Route path="/" element={<Layout lang="en" />}>
          <Route index element={<HomePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
