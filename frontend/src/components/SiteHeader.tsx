import { Link, useLocation } from "react-router";
import { localePath, switchLanguagePath, useLang, useStrings } from "../i18n/language";
import { LANGS } from "../i18n/strings";
import { usePalette } from "../palette/paletteContext";

export function SiteHeader() {
  const lang = useLang();
  const t = useStrings();
  const { pathname } = useLocation();
  const palette = usePalette();
  const current = (path: string) => (pathname === localePath(lang, path) ? "page" : undefined);

  return (
    <header className="site-header">
      <Link className="wordmark" to={localePath(lang, "/")} aria-label={`cxdy, ${t.nav.home}`}>cxdy</Link>
      <nav className="site-header__nav" aria-label={t.nav.label}>
        <Link className="nav-link" to={localePath(lang, "/projects")} aria-current={current("/projects")}>{t.nav.projects}</Link>
        <Link className="nav-link" to={localePath(lang, "/writing")} aria-current={current("/writing")}>{t.nav.writing}</Link>
      </nav>
      <div className="lang-switch" role="group" aria-label={t.langSwitch.label}>
        {LANGS.map((code) => (
          <Link key={code} to={switchLanguagePath(pathname, code)} lang={code} hrefLang={code} aria-current={code === lang ? "true" : undefined}>
            {code.toUpperCase()}
          </Link>
        ))}
      </div>
      <button
        type="button"
        className="cmd-trigger"
        aria-haspopup="dialog"
        aria-expanded={palette.isOpen}
        aria-keyshortcuts="Meta+K Control+K"
        onClick={(event) => palette.open(event.currentTarget)}
      >
        <span className="cmd-trigger__prompt" aria-hidden="true">›</span>
        {t.trigger}
        <kbd>{palette.shortcutLabel}</kbd>
      </button>
    </header>
  );
}
