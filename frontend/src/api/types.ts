// Shapes returned by the API under /api (see backend/src/db/schema and repositories).

import type { Lang } from "../i18n/strings";

export type Project = {
  id: string;
  title: string;
  slug: string;
  description: string;
  technologies: string[];
  githubUrl: string;
  deployUrl: string | null;
  imageUrl: string | null;
  /** Language of the text served: the page's when translated, else the original's. */
  lang: Lang;
  featured: boolean;
  order: number | null;
  createdAt: string;
};

export type Tag = { id: string; name: string; slug: string };
export type Category = { id: string; name: string; slug: string };

/** An item of `GET /api/posts`: no `content`, plus the computed `readingMinutes`. */
export type PostSummary = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  coverImage: string | null;
  /** Language of the text served: the page's when translated, else the original's. */
  lang: Lang;
  published: boolean;
  publishedAt: string | null;
  createdAt: string;
  readingMinutes: number;
  category: Category | null;
  tags: { tag: Tag }[];
};

export type Page<T> = {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};

/** `GET /api/projects/slug/:slug`: the list fields plus the optional Markdown write-up. */
export type ProjectDetail = Project & { content: string | null; /** The write-up may stay in the original language when only the description is translated. */ contentLang: Lang };

/** `GET /api/posts/slug/:slug`: everything, including the Markdown body (no computed reading time). */
export type PostDetail = Omit<PostSummary, "readingMinutes"> & { content: string };

export type PostLink = { title: string; slug: string; lang: Lang };
export type Adjacent = { previous: PostLink | null; next: PostLink | null };
