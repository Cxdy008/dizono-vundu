import { links, person } from "../content/site";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <span className="meta">© {new Date().getFullYear()} {person.name}</span>
      <div className="site-footer__links">
        {links.email && <a className="link" href={`mailto:${links.email}`}>Email</a>}
        <a className="link" href={links.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>
        <a className="link" href={links.x} target="_blank" rel="noopener noreferrer">X ↗</a>
        <a className="link" href={links.github} target="_blank" rel="noopener noreferrer">GitHub ↗</a>
      </div>
    </footer>
  );
}
