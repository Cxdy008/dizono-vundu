import type { Adjacent, Category, Page, PostDetail, PostSummary, Project, ProjectDetail, Tag } from "./types";

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, path: string) {
    super(`GET ${path} failed with ${status}`);
    this.status = status;
  }
}

const TIMEOUT_MS = 10_000;

// Same origin in production; Vite proxies /api in development.
async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  // Give up after a while so a hung request turns into "couldn't load", never an endless skeleton.
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const response = await fetch(`/api${path}`, {
    headers: { accept: "application/json" },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) throw new ApiError(response.status, path);
  return response.json() as Promise<T>;
}

export const isNotFound = (error: unknown) => error instanceof ApiError && error.status === 404;

export type PostsQuery = { page?: number; limit?: number; category?: string; tag?: string };
const toSearch = (query: PostsQuery) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value !== undefined && value !== "") params.set(key, String(value));
  return params.toString();
};

export const api = {
  /** Ordered by the API: featured first, then `order`, then newest. */
  projects: (signal?: AbortSignal) => getJson<Project[]>("/projects", signal),
  /** Published posts only: the public site never asks for drafts. */
  latestPosts: (limit: number, signal?: AbortSignal) =>
    getJson<Page<PostSummary>>(`/posts?limit=${limit}`, signal).then((page) => page.data),
  /** One page of published posts, optionally filtered by category or tag slug. */
  posts: (query: PostsQuery, signal?: AbortSignal) => getJson<Page<PostSummary>>(`/posts?${toSearch(query)}`, signal),
  project: (slug: string, signal?: AbortSignal) => getJson<ProjectDetail>(`/projects/slug/${encodeURIComponent(slug)}`, signal),
  /** A post by slug. With a session the API also returns drafts (shown as a preview). */
  post: (slug: string, signal?: AbortSignal) => getJson<PostDetail>(`/posts/slug/${encodeURIComponent(slug)}`, signal),
  adjacent: (id: string, signal?: AbortSignal) => getJson<Adjacent>(`/posts/${id}/adjacent`, signal),
  categories: (signal?: AbortSignal) => getJson<Category[]>("/categories", signal),
  tags: (signal?: AbortSignal) => getJson<Tag[]>("/tags", signal),
};
