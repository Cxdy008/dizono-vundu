import type { Page, PostSummary, Project } from "./types";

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

export const api = {
  /** Ordered by the API: featured first, then `order`, then newest. */
  projects: (signal?: AbortSignal) => getJson<Project[]>("/projects", signal),
  /** Published posts only: the public site never asks for drafts. */
  latestPosts: (limit: number, signal?: AbortSignal) =>
    getJson<Page<PostSummary>>(`/posts?limit=${limit}`, signal).then((page) => page.data),
};
