# DESIGN.md · cxdy.me

> If this file and the code disagree, the code wins until the person decides. Note the conflict under Open questions.

## Product
Personal portfolio and technical blog at `cxdy.me`, built by and for one developer. The public site serves the projects, posts, categories and tags from the API under `/api`; images come from `/api/uploads/...`. A private admin area, used only by the owner, handles login, managing posts and projects, and image uploads.
Main visitor: **recruiters and companies**. Main job of the most-used screen (home): in a few seconds, understand who he is and what he builds, then open a project, read a post, or get in touch.
Devices: desktop first, since recruiters mostly review on laptops, but fully usable on phones (assumed).

## Audience and voice
Recruiters, hiring managers and engineers; technical enough to judge projects and code.
Voice: **direct and personal**. First person, short sentences, no marketing jargon. E.g. "I build web apps. Here's what I've shipped."
Language: **bilingual, English and Portuguese**: the interface is translatable, and posts and projects are in one language or the other. Dates in a format readable in both languages, e.g. `29 Nov 2026` / `29 nov 2026` (assumed).

## Mood
Words: **minimalist, technical**, and still original. In the owner's words: "um meio termo para poder transmitir a minha mensagem, o meu conhecimento e as minhas experiências… minimalista, mas sem perder a originalidade."
**A subtle nod to the agentic era.** The design itself should carry small references to, or reminders of, AI agents, "de forma sútil, sem ser algo exagerado". It should be a quiet detail a developer notices, not a theme that takes over the page. In function, it shows up as a command palette (see Constraints).
Never like:
- generic or "vibecoded" (the default template look);
- extravagant or loud;
- strong, saturated colours;
- heavy animations or transitions;
- the default shadcn/ui look (shadowed cards, 12 px corners, Geist everywhere);
- emoji used as list markers;
- sales-page stat rows ("10+ years", "145K+").

## Brand
There was no prior brand (no logo, colours or fonts); everything below was proposed during setup and approved by the owner unless marked "(assumed)".
- Palette (approved 2026-11-29): warm paper `#fbfaf7`, near-black text `#1c1b18`, greys for structure. One accent, **signal green** `#2f6b4f`, only for small details: the focus ring, live/status marks and the agent nod. Never used on large areas.
- Type (approved): **Instrument Sans** for reading and UI; **JetBrains Mono** only for metadata and code. Both self-hosted (OFL); no Geist.
- Shape: small radii (2/4/6 px); shadows only on floating pieces.
- Wordmark: a simple type treatment of "cxdy" (assumed). No logo.
- Design system source: `frontend/src/styles/tokens.css` (tokens), `frontend/src/styles/components.css` (components) and `frontend/design/` (guide: `guide-foundations.html`, `guide-components.html`; screen boards `1.1-home-*.html`; index in `index.html`). View the guide through a local server from `frontend/` (e.g. `python3 -m http.server 4173`): a sandboxed browser opening the file directly can't load the CSS and fonts beside it.

## References
- **augustogalego.com** (Next.js, Tailwind, shadcn/ui; Geist Sans and Geist Mono; neutral palette, light only)
  - take: the **sober palette** (near-black and white, greys, colour only in details) and the **direct hero** (name, role and what he does up front, with clear links and calls to action);
  - avoid: the **default shadcn look** (shadowed cards, 12 px corners, Geist), **emoji as list markers**, and the **row of stats**.

## Constraints
- Light theme only.
- Phone (390 px) to desktop (1280 px+), with a readable article column for long posts (assumed).
- WCAG AA contrast and visible keyboard focus (assumed).
- Motion: minimal. Small colour and opacity changes only; no entrance animations, parallax or heavy transitions. Exceptions, asked for by the owner: the wordmark caret blinks (hard on/off) and the status dot slowly glows and dims, both still under reduced motion; and two on the home page: the technology strip (slow, pauses on hover or focus, still under reduced motion) and the graph band before the footer (draws in once, then reacts to the pointer; already drawn under reduced motion).
- Colour: full brand colour only at the centre of the technology strip; everywhere else the accent stays in small details.
- Command palette: ⌘K / Ctrl+K opens a text command box to navigate and search the site (pages, posts, projects, language). It must be fully keyboard-operable, with an equivalent visible way in for touch and for people who don't know the shortcut.
- One outline icon set (assumed).
- The frontend is React 19 with Vite, served from the same Cloudflare Worker as the API (same origin, under `/api`).
- Hero: text only for now, no portrait photo.
- Contact: personal email (the address lives only in the site content, never in this repo) and LinkedIn `linkedin.com/in/dizono-vundu/`. No contact form.
- Image fields hold either an uploaded `/api/uploads/...` path or an external http(s) URL. Supported formats: JPEG, PNG, GIF, WebP and AVIF; SVG is not supported.

## Decisions log
- 2026-11-29 — Main audience is recruiters and companies — the home page prioritises who he is and what he has built, with the blog adding credibility.
- 2026-11-29 — Bilingual (EN/PT) — wider reach; it affects routes and the backend's content model.
- 2026-11-29 — Light theme only — simpler and fits the sober palette; it halves the states to design.
- 2026-11-29 — Avoid the default shadcn look, emoji bullets and stat rows — the owner wants nothing generic or "vibecoded".
- 2026-11-29 — A subtle nod to AI agents, plus a ⌘K command palette — the portfolio should show the agentic era without making it the theme.
- 2026-11-29 — Hero is text only; contact is the personal email plus LinkedIn — no photo for now, no form to build or moderate.
- 2026-11-29 — Foundations approved (tokens, type, space, radius, shadow, motion, interaction rules, writing) — a sober, technical base distinct from the default shadcn look; the guide lives in HTML in the repo so design and code share one token file.
- 2027-01-01 — Home content: header (wordmark, Projects, Writing, EN/PT, ⌘K), text hero with a GitHub link, a technology strip, up to 4 featured projects, the 3 latest posts, footer with email, LinkedIn and GitHub — who he is and what he built first, the blog as proof.
- 2027-01-01 — Agent nod: a static green caret after the wordmark and a ⌘K trigger written as a prompt (“› Jump to…”), plus a trace rail on project and post lists and a status line above the name — picked from three options (cursor, trace, session); quiet enough for a recruiter's first read, noticeable to a developer. (Caret changed later the same day: it blinks — see below.)
- 2027-01-01 — Status line text is fixed in the frontend's content (EN and PT), changed by commit; it is hidden when there is nothing true to say — no backend field needed, and a stale claim is worse than none.
- 2027-01-01 — With no published posts, the home hides the writing section — a recruiter never sees an empty block.
- 2027-01-01 — The public site never shows drafts, even with a session — the home shows what any visitor sees; drafts stay in the admin area. Done: the posts list returns drafts only to a session that also passes `?drafts=true`, and the site never passes it.
- 2027-01-01 — Project entries on the home are text only (no images) — sober, fast, and avoids the template card grid; images belong on the project page.
- 2027-01-01 — A section that fails to load says so in place with “Try again”; the rest of the page keeps working — one failing request shouldn't blank the page.
- 2027-01-01 — Home components approved (wordmark, nav link, language switch, command trigger, status line, trace list and entries, skeleton, secondary button and inline error, page frame); new token `width-aside` (200px).
- 2027-01-01 — Technology strip before the projects: logos only (TypeScript, Python, Kotlin, Node.js, Bun, React, PostgreSQL, Docker, Git, Linux, Java, Go, NumPy, pandas), the projects' own full-colour marks from Devicon (MIT) — Simple Icons was tried and dropped because it flattens multi-colour logos like NumPy and Python into one colour; sliding slowly, each logo is greyscale at the edges and gains its real colours towards the centre — inspired by the customer strip on thinkingmachines.ai/tinker, with the colour shift as its own twist.
- 2027-01-01 — The technology strip has no rules above or below (48px of space instead), and the projects section after it drops its top rule — it reads as part of the hero rather than a separate band.
- 2027-01-01 — Graph band before the footer: nodes and links that draw in like an agent's run and light the node nearest the pointer — inspired by the TinkerToy pattern on the same page, redrawn as a graph to fit the agent nod.
- 2027-01-01 — Command palette: a dialog near the top centre, like Spotlight, over the page blurred under translucent paper (tokens `color-backdrop`, `blur-backdrop`; solid when reduced transparency is asked for); fade only. It searches project and post titles and technologies in the browser (the API has no search), and jumps to pages, contact links and the other language — the page stays visible behind, so it's clear where you are.
- 2027-01-01 — The wordmark caret blinks like a terminal cursor (hard on/off, `duration-blink` 1100 ms per cycle) and the active status dot glows brighter and dims like a status light (`duration-pulse` 2400 ms); both asked for by the owner, both still under reduced motion, the idle dot stays still.
- 2027-01-01 — Interface languages are addressed by URL: English at `/…`, Portuguese at `/pt/…`; the EN/PT switch keeps the same page — shareable links, no stored preference.
- 2027-01-01 — X (x.com/Cxdy008) joins the footer and the palette's Contact group, between LinkedIn and GitHub.
- 2027-01-01 — Inner pages: Projects (2.1), Project (2.2), Writing (3.1), Post (3.2), each with loading, couldn't load and not found — the rest of the public site after the home.
- 2027-01-01 — Projects get an optional long write-up in Markdown (problem, decisions, what I'd change) — a case study is what a recruiter reads; without one the page ends after the links.
- 2027-01-01 — Post and project text is Markdown, rendered with markdown-it and highlight.js in one shared module; raw HTML is escaped — the guide shows exactly what ships, and no post can run script.
- 2027-01-01 — Code blocks: light fill, language and a borderless Copy ("Copied" in green for 2 s), three quiet syntax colours from the palette; on a phone they run edge to edge and scroll inside.
- 2027-01-01 — Writing list: categories as nav-link filters and a newer / older pager, both in the URL; a changing list stays on screen dimmed instead of returning to a skeleton. No technology filter on Projects — few projects, and the palette already searches by technology.
- 2027-01-01 — Drafts opened by URL with a session show as a preview with an ochre "Draft — only you can see this" strip, never in lists — to review a post as it will look before publishing.
- 2027-01-01 — Inner pages are one left-aligned reading column (680px) under a page head with the page's one display title, lined up with the home hero.
- 2027-01-01 — The page frame fills at least the screen height: on short pages the content area stretches, so the graph band and footer always sit at the bottom (asked for by the owner).
- 2027-01-01 — Bilingual content: each post and project has an original language and an optional translation (title, summary, text; description and write-up for projects). The site shows the page's language and, without a translation, the original with a quiet "only in English / só em português" note. Why: nothing is hidden from either audience, and only what's worth translating gets translated. Built in its own PR after the inner pages.
- 2027-01-01 — Language note (guide 21) on detail pages and the existing language mark (06) in lists, shown only when the original comes back on a page in the other language; the original text carries `lang`. Why: the switch of language is announced, quietly, instead of surprising the reader.
- 2027-01-01 — Admin area uses the public site's tokens and pieces, denser (compact tables and forms) — one design system to keep, and only the owner uses it.
- 2027-01-01 — An About page comes after the admin — the admin unlocks publishing; About follows, linked from the menu and the hero.
- 2027-01-02 — Draft translations through OpenRouter: in an editor's translation tab, “Gerar rascunho da tradução” translates the original's fields as they are in the editor and fills the translation for review; nothing is saved until Guardar, and a warn strip marks the text as machine-made. Model set by `OPENROUTER_MODEL`. Why: translating becomes minutes of review instead of rewriting, without publishing anything unreviewed.
- 2027-01-02 — The original language is a required choice when creating a post or project (radios Português / English, nothing preselected; the API refuses a create without `lang`). Either language can be the original, and the translation goes the other way. Why: a post written in Portuguese must never be filed as English by omission.
- 2027-01-02 — The Markdown editor previews as you type, like Obsidian's Live Preview (guide 31): one pane in the post's own type, where only the line with the cursor shows its Markdown marks; no Write / Preview tabs. Built on CodeMirror 6, loaded only in the admin. Why: asked by the owner; writing and reading the result become one step.
- 2027-01-02 — Admin screens (4.1–4.6): Login, Posts, Post editor, Projects, Project editor, Categories and tags, under `/admin`, interface in Portuguese only, desktop-first but usable at 390 px. Lists are compact tables whose whole row opens the editor; editors end in a sticky save bar; translations are a tab of the editor. Why: the owner is the only user; one design system with the public site.
- 2027-01-02 — The admin login is a split screen (components 32): the form centred on the left, the site's graph band filling the right side on the same paper ground, fading out towards the form, with the API status (`GET /api/health`) and the last published post at its foot; on a phone it is a short band above the form, fading downwards. Nothing private shows before login. Why: the single centred form left most of the screen empty.

## Open questions
- A CV / résumé download, and in which languages?
- Desktop-first priority and the 390 px / 1280 px widths (assumed).
