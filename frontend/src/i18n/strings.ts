// Interface copy in both languages. Written per language, not translated word by word
// (DESIGN.md › How we write). Content (projects, posts) comes from the API as written.

export type Lang = "en" | "pt";
export const LANGS: Lang[] = ["en", "pt"];

const en = {
  htmlTitle: "Dizono Vundu",
  nav: { label: "Main", projects: "Projects", writing: "Writing", home: "Home" },
  langSwitch: { label: "Language" },
  trigger: "Jump to…",
  status: "building cxdy.me · front end in progress",
  hero: {
    role: "Software developer",
    pitch: "I build web apps and APIs end to end, from the database schema to the last pixel. Right now: this site, on Cloudflare Workers and Postgres.",
  },
  techStrip: "Technologies I use",
  projects: { title: "Selected projects", more: "all projects →", what: "projects", technologies: "Technologies", live: "Live ↗" },
  posts: { title: "Recent writing", more: "all posts →", what: "posts", readingTime: (minutes: number) => `${minutes} min read` },
  errors: {
    couldntLoad: (what: string) => `Couldn't load the ${what}. Check your connection and try again.`,
    tryAgain: "Try again",
  },
  palette: {
    label: "Search and jump",
    placeholder: "Search projects, posts and pages…",
    inputLabel: "Search the site",
    cancel: "Cancel",
    groups: { goTo: "Go to", contact: "Contact", language: "Language", projects: "Projects", writing: "Writing", content: "Projects and posts" },
    meta: { page: "page", project: "project", post: "post", mail: "mail", link: "↗ link" },
    otherLanguage: "Ler em português",
    noResults: (query: string) => `No results for “${query}”.`,
    noResultsHint: "Try a technology, like “postgres”, or go to all posts.",
    couldntLoad: "Couldn't load projects and posts. Pages still work.",
    hints: { move: "↑↓ move", open: "↵ open", close: "esc close" },
  },
  notFound: { title: "This page isn't here yet.", body: "The site is being built one page at a time.", home: "Back to the home page" },
  months: ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"],
};

export type Strings = typeof en;

const pt: Strings = {
  htmlTitle: "Dizono Vundu",
  nav: { label: "Principal", projects: "Projetos", writing: "Escrita", home: "Início" },
  langSwitch: { label: "Idioma" },
  trigger: "Ir para…",
  status: "a construir cxdy.me · frontend em curso",
  hero: {
    role: "Programador",
    pitch: "Construo aplicações web e APIs de ponta a ponta, do esquema da base de dados ao último pixel. Neste momento: este site, em Cloudflare Workers e Postgres.",
  },
  techStrip: "Tecnologias que uso",
  projects: { title: "Projetos em destaque", more: "todos os projetos →", what: "projetos", technologies: "Tecnologias", live: "Ver ↗" },
  posts: { title: "Escrita recente", more: "todos os posts →", what: "posts", readingTime: (minutes: number) => `${minutes} min de leitura` },
  errors: {
    couldntLoad: (what: string) => `Não foi possível carregar os ${what}. Verifica a ligação e tenta de novo.`,
    tryAgain: "Tentar de novo",
  },
  palette: {
    label: "Pesquisar e ir para",
    placeholder: "Pesquisar projetos, posts e páginas…",
    inputLabel: "Pesquisar no site",
    cancel: "Cancelar",
    groups: { goTo: "Ir para", contact: "Contacto", language: "Idioma", projects: "Projetos", writing: "Escrita", content: "Projetos e posts" },
    meta: { page: "página", project: "projeto", post: "post", mail: "email", link: "↗ link" },
    otherLanguage: "Read in English",
    noResults: (query: string) => `Sem resultados para “${query}”.`,
    noResultsHint: "Experimenta uma tecnologia, como “postgres”, ou vai para todos os posts.",
    couldntLoad: "Não foi possível carregar os projetos e os posts. As páginas continuam a funcionar.",
    hints: { move: "↑↓ mover", open: "↵ abrir", close: "esc fechar" },
  },
  notFound: { title: "Esta página ainda não existe.", body: "O site está a ser construído uma página de cada vez.", home: "Voltar ao início" },
  months: ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"],
};

export const STRINGS: Record<Lang, Strings> = { en, pt };
