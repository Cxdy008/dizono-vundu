// Shapes returned by the API under /api (see backend/src/db/schema and repositories).

export type Project = {
  id: string;
  title: string;
  slug: string;
  description: string;
  technologies: string[];
  githubUrl: string;
  deployUrl: string | null;
  imageUrl: string | null;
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
export type ProjectDetail = Project & { content: string | null };

/** `GET /api/posts/slug/:slug`: everything, including the Markdown body (no computed reading time). */
export type PostDetail = Omit<PostSummary, "readingMinutes"> & { content: string };

export type PostLink = { title: string; slug: string };
export type Adjacent = { previous: PostLink | null; next: PostLink | null };
