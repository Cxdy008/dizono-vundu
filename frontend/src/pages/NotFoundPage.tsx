import { Link } from "react-router";
import { localePath, useLang, useStrings } from "../i18n/language";

/** Placeholder for pages not designed yet (projects, writing, detail pages) and unknown URLs. */
export function NotFoundPage() {
  const lang = useLang();
  const t = useStrings();
  return (
    <section className="hero">
      <h1 className="hero__name">{t.notFound.title}</h1>
      <p className="hero__pitch">{t.notFound.body}</p>
      <div className="hero__links"><Link className="link" to={localePath(lang, "/")}>{t.notFound.home}</Link></div>
    </section>
  );
}
