import { formatDate } from "../i18n/language";
import { STRINGS, type Lang } from "../i18n/strings";
import type { Category, PostDetail, PostSummary, Project, ProjectDetail, Tag } from "../api/types";

// Requests of the admin: same origin, the session cookie (Path=/api) goes with them.
// A 401 on any request means the session ended: the admin sends the user to the login page.

export class AdminError extends Error {
  readonly status: number;
  /** Seconds to wait, from Retry-After (only on 429). */
  readonly retryAfter: number | null;
  constructor(status: number, message: string, retryAfter: number | null = null) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

const TIMEOUT_MS = 15_000;
/** Translating a long post can take a while on the provider's side. */
const TRANSLATE_TIMEOUT_MS = 95_000;

let onUnauthorized: () => void = () => {};
/** Set once by the admin frame: what to do when a request comes back 401. */
export const setUnauthorizedHandler = (handler: () => void) => { onUnauthorized = handler; };

type Options = { method?: string; body?: unknown; signal?: AbortSignal; timeout?: number; quiet401?: boolean };

async function request<T>(path: string, { method = "GET", body, signal, timeout = TIMEOUT_MS, quiet401 = false }: Options = {}): Promise<T> {
  const limit = AbortSignal.timeout(timeout);
  const isForm = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: { accept: "application/json", ...(body !== undefined && !isForm ? { "content-type": "application/json" } : {}) },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, limit]) : limit,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new AdminError(0, limit.aborted ? "timeout" : "network");
  }
  if (response.status === 401 && !quiet401) onUnauthorized();
  if (!response.ok) {
    const data = await response.json().catch(() => null) as { error?: string } | null;
    const retry = Number(response.headers.get("retry-after"));
    throw new AdminError(response.status, data?.error ?? response.statusText, Number.isFinite(retry) && retry > 0 ? retry : null);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export type Counts = { all: number; draft: number; published: number };
export type AdminPostSummary = PostSummary & { translations: Lang[] };
export type AdminProject = Project & { translations: Lang[] };
export type Counted<T> = T & { postCount: number };
export type PostTranslation = { postId: string; lang: Lang; title: string; summary: string; content: string };
export type ProjectTranslation = { projectId: string; lang: Lang; title: string | null; description: string; content: string | null };

export type PostInput = {
  title: string; slug: string; summary: string; content: string; categoryId: string;
  lang: Lang; tagIds: string[]; coverImage: string | null; published?: boolean;
};
export type ProjectInput = {
  title: string; slug: string; description: string; content: string | null; technologies: string[];
  githubUrl: string; deployUrl: string | null; imageUrl: string | null; lang: Lang; featured: boolean; order: number | null;
};
export type TranslateFields = Partial<Record<"title" | "summary" | "description" | "content", string>>;

const q = (params: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== "") search.set(key, String(value));
  return search.toString();
};

export const adminApi = {
  me: (signal?: AbortSignal) => request<{ id: string; email: string; name: string }>("/auth/me", { signal, quiet401: true }),
  login: (email: string, password: string) => request<void>("/auth/login", { method: "POST", body: { email, password }, quiet401: true }),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  /** Used by the login page's status line: how long the API takes to answer. */
  async health(signal?: AbortSignal) {
    const start = performance.now();
    await request<{ status: string }>("/health", { signal, timeout: 5_000, quiet401: true });
    return Math.round(performance.now() - start);
  },

  posts: (query: { page: number; status?: "draft" | "published" }, signal?: AbortSignal) =>
    request<{ data: AdminPostSummary[]; meta: { page: number; limit: number; total: number; totalPages: number; counts: Counts } }>(
      `/posts?${q({ drafts: "true", limit: 20, ...query })}`, { signal }),
  post: (id: string, signal?: AbortSignal) => request<PostDetail>(`/posts/${id}`, { signal }),
  createPost: (input: PostInput) => request<PostDetail>("/posts", { method: "POST", body: input }),
  updatePost: (id: string, input: Partial<PostInput>) => request<PostDetail>(`/posts/${id}`, { method: "PATCH", body: input }),
  deletePost: (id: string) => request<unknown>(`/posts/${id}`, { method: "DELETE" }),
  postTranslations: (id: string, signal?: AbortSignal) => request<PostTranslation[]>(`/posts/${id}/translations`, { signal }),
  putPostTranslation: (id: string, lang: Lang, input: { title: string; summary: string; content: string }) =>
    request<PostTranslation>(`/posts/${id}/translations/${lang}`, { method: "PUT", body: input }),
  deletePostTranslation: (id: string, lang: Lang) => request<unknown>(`/posts/${id}/translations/${lang}`, { method: "DELETE" }),

  projects: (signal?: AbortSignal) => request<AdminProject[]>("/projects?admin=true", { signal }),
  project: (id: string, signal?: AbortSignal) => request<ProjectDetail>(`/projects/${id}`, { signal }),
  createProject: (input: ProjectInput) => request<ProjectDetail>("/projects", { method: "POST", body: input }),
  updateProject: (id: string, input: Partial<ProjectInput>) => request<ProjectDetail>(`/projects/${id}`, { method: "PATCH", body: input }),
  deleteProject: (id: string) => request<unknown>(`/projects/${id}`, { method: "DELETE" }),
  projectTranslations: (id: string, signal?: AbortSignal) => request<ProjectTranslation[]>(`/projects/${id}/translations`, { signal }),
  putProjectTranslation: (id: string, lang: Lang, input: { title: string | null; description: string; content: string | null }) =>
    request<ProjectTranslation>(`/projects/${id}/translations/${lang}`, { method: "PUT", body: input }),
  deleteProjectTranslation: (id: string, lang: Lang) => request<unknown>(`/projects/${id}/translations/${lang}`, { method: "DELETE" }),

  categories: (signal?: AbortSignal) => request<Counted<Category>[]>("/categories", { signal }),
  createCategory: (name: string, slug: string) => request<Category>("/categories", { method: "POST", body: { name, slug } }),
  updateCategory: (id: string, name: string, slug: string) => request<Category>(`/categories/${id}`, { method: "PATCH", body: { name, slug } }),
  deleteCategory: (id: string) => request<unknown>(`/categories/${id}`, { method: "DELETE" }),
  tags: (signal?: AbortSignal) => request<Counted<Tag>[]>("/tags", { signal }),
  createTag: (name: string, slug: string) => request<Tag>("/tags", { method: "POST", body: { name, slug } }),
  updateTag: (id: string, name: string, slug: string) => request<Tag>(`/tags/${id}`, { method: "PATCH", body: { name, slug } }),
  deleteTag: (id: string) => request<unknown>(`/tags/${id}`, { method: "DELETE" }),

  upload: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<{ key: string; url: string }>("/uploads", { method: "POST", body: form, timeout: 60_000 });
  },
  translate: (from: Lang, to: Lang, fields: TranslateFields) =>
    request<TranslateFields>("/translate", { method: "POST", body: { from, to, fields }, timeout: TRANSLATE_TIMEOUT_MS }),
};

/** Lowercase, accents removed, words joined by hyphens: how slugs are proposed from titles and names. */
export const slugify = (text: string) => text
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

/** "29 nov 2026", the site's own date format. */
export const formatDatePt = (iso: string | null) => (iso ? formatDate(iso, STRINGS.pt) : "—");

/** "há 4 dias", "hoje": for the login page's last-post line. */
export const relativeDaysPt = (iso: string) => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "hoje";
  if (days === 1) return "ontem";
  if (days < 60) return `há ${days} dias`;
  const months = Math.round(days / 30);
  return months < 24 ? `há ${months} meses` : `há ${Math.round(days / 365)} anos`;
};

export const LANG_NAME: Record<Lang, string> = { pt: "português", en: "inglês" };
export const otherLang = (lang: Lang): Lang => (lang === "pt" ? "en" : "pt");

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const UPLOAD_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"];

/** A file the API would refuse, said before sending it; null when it's fine. */
export const uploadProblem = (file: File) => {
  if (file.type === "image/svg+xml") return "SVG não é aceite. Usa PNG, JPG, WebP, GIF ou AVIF.";
  if (!UPLOAD_TYPES.includes(file.type)) return "Formato não aceite. Usa PNG, JPG, WebP, GIF ou AVIF.";
  if (file.size > MAX_UPLOAD_BYTES) return `A imagem tem ${(file.size / 1024 / 1024).toFixed(1).replace(".", ",")} MB. O máximo é 5 MB.`;
  return null;
};

/** Plain Portuguese for an error the user should see. */
export const describeError = (error: unknown, fallback: string) => {
  if (!(error instanceof AdminError)) return fallback;
  if (error.status === 0) return error.message === "timeout" ? "O servidor demorou demasiado a responder. Tenta de novo." : "Sem ligação ao servidor. Verifica a rede e tenta de novo.";
  if (error.status === 503 && /storage/i.test(error.message)) return "O armazenamento de imagens não está configurado neste servidor.";
  return fallback;
};

/** Words and reading minutes, as the editor's toolbar shows them. */
export const wordStats = (text: string) => {
  const words = text.trim().match(/\S+/g)?.length ?? 0;
  const formatted = new Intl.NumberFormat("pt-PT").format(words).replace(/\s/g, " ");
  return words ? `${formatted} palavra${words === 1 ? "" : "s"} · ${Math.max(1, Math.ceil(words / 220))} min` : "0 palavras";
};

export type DraftState = { kind: "idle" } | { kind: "generating" } | { kind: "generated" } | { kind: "error"; message: string } | { kind: "off" };
export const draftError = (error: unknown): DraftState => {
  if (error instanceof AdminError && error.status === 503) return { kind: "off" };
  return { kind: "error", message: describeError(error, "Não foi possível gerar o rascunho. Tenta de novo.") };
};

/** What the save bar says: saving and errors first, then unsaved changes, then the last save. */
export type SaveState = "clean" | "dirty" | "saving" | "saved" | "error";
export type SaveResult = { state: "idle" | "saving" | "saved" | "error"; message?: string | null };
export const saveShown = (result: SaveResult, dirty: boolean): SaveState =>
  result.state === "saving" || result.state === "error" ? result.state : dirty ? "dirty" : result.state === "saved" ? "saved" : "clean";
