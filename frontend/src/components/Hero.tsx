import { links, person } from "../content/site";
import { useStrings } from "../i18n/language";

export function Hero() {
  const t = useStrings();
  return (
    <section className="hero">
      {t.status && (
        <div className="hero__status"><span className="status meta">{t.status}</span></div>
      )}
      <h1 className="hero__name">{person.name}</h1>
      <p className="hero__role">{t.hero.role}</p>
      <p className="hero__pitch">{t.hero.pitch}</p>
      <div className="hero__links">
        <a className="link" href={links.github} target="_blank" rel="noopener noreferrer">GitHub ↗</a>
      </div>
    </section>
  );
}
