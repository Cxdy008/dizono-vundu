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
- Design system source: `frontend/src/styles/tokens.css` (tokens) and `frontend/design/` (guide: `guide-foundations.html`, component index in `index.html`).

## References
- **augustogalego.com** (Next.js, Tailwind, shadcn/ui; Geist Sans and Geist Mono; neutral palette, light only)
  - take: the **sober palette** (near-black and white, greys, colour only in details) and the **direct hero** (name, role and what he does up front, with clear links and calls to action);
  - avoid: the **default shadcn look** (shadowed cards, 12 px corners, Geist), **emoji as list markers**, and the **row of stats**.

## Constraints
- Light theme only.
- Phone (390 px) to desktop (1280 px+), with a readable article column for long posts (assumed).
- WCAG AA contrast and visible keyboard focus (assumed).
- Motion: minimal. Small colour and opacity changes only; no entrance animations, parallax or heavy transitions.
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

## Open questions
- Bilingual: how are languages addressed (e.g. `/en/...` and `/pt/...`, or a switcher)? Does each post or project carry a language, or translations of each other? This needs backend changes: posts and projects have no language field today.
- A CV / résumé download, and in which languages?
- Is there an "About" page, or does the home page carry it?
- Which links go in the hero (GitHub, LinkedIn, others)?
- Admin area: same visual language as the public site, or a plainer utilitarian UI?
- Desktop-first priority and the 390 px / 1280 px widths (assumed).
- What form the agent nod takes is still open, to be explored as options when designing. Ideas, none decided:
  - a status or "thinking" cue;
  - a cursor or prompt mark next to the wordmark;
  - trace-style lines on metadata;
  - the palette styled like an agent prompt.
