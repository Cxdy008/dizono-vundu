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
