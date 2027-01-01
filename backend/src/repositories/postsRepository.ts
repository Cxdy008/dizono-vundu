import { db } from "@/db/client";
import { postTags, posts } from "@/db/schema";
import { hasChanges } from "@/lib/hasChanges";
import { and, desc, eq, inArray, sql, type SQL } from "drizzle-orm";

const withRelations = { category: true, tags: { with: { tag: true } } } as const;

const WORDS_PER_MINUTE = 220;
const readingMinutes = (content: typeof posts.content) =>
  sql<number>`greatest(1, ceil(coalesce(array_length(regexp_split_to_array(trim(${content}), '\\s+'), 1), 0) / ${WORDS_PER_MINUTE}::numeric))::int`;

export type PostFilters = {
  publishedOnly: boolean;
  categoryId?: string;
  tagId?: string;
};

const filtersToWhere = ({ publishedOnly, categoryId, tagId }: PostFilters): SQL | undefined => and(
  publishedOnly ? eq(posts.published, true) : undefined,
  categoryId ? eq(posts.categoryId, categoryId) : undefined,
  tagId
    ? inArray(posts.id, db.select({ id: postTags.postId }).from(postTags).where(eq(postTags.tagId, tagId)))
    : undefined,
);

export const postsRepository = {
  /**
   * Paginated listing; omits `content` to keep list payloads small, and adds
   * `readingMinutes` (words / 220, at least 1) computed in Postgres instead.
   */
  async findPage(filters: PostFilters, { page, limit }: { page: number; limit: number }) {
    const where = filtersToWhere(filters);
    const [items, total] = await Promise.all([
      db.query.posts.findMany({
        where,
        columns: { content: false },
        extras: (table) => ({ readingMinutes: readingMinutes(table.content).as("reading_minutes") }),
        with: withRelations,
        orderBy: [sql`${posts.publishedAt} desc nulls last`, desc(posts.createdAt)],
        limit,
        offset: (page - 1) * limit,
      }),
      db.$count(posts, where),
    ]);
    return { items, total };
  },
  findById: (id: string) => db.query.posts.findFirst({
    where: (posts, { eq }) => eq(posts.id, id),
    with: withRelations,
  }),
  findBySlug: (slug: string) => db.query.posts.findFirst({
    where: (posts, { eq }) => eq(posts.slug, slug),
    with: withRelations,
  }),
  createWithTags: (post: typeof posts.$inferInsert, tagIds: string[]) => db.transaction(async (tx) => {
    const [created] = await tx.insert(posts).values(post).returning();
    if (tagIds.length) await tx.insert(postTags).values(tagIds.map((tagId) => ({ postId: created.id, tagId })));
    return created;
  }),
  updateWithTags: (id: string, post: Partial<typeof posts.$inferInsert>, tagIds: string[] | undefined) =>
    db.transaction(async (tx) => {
      const [updated] = hasChanges(post)
        ? await tx.update(posts).set(post).where(eq(posts.id, id)).returning()
        : [];
      if (tagIds) {
        await tx.delete(postTags).where(eq(postTags.postId, id));
        if (tagIds.length) await tx.insert(postTags).values(tagIds.map((tagId) => ({ postId: id, tagId })));
      }
      return updated;
    }),
  delete: (id: string) => db.delete(posts).where(eq(posts.id, id)).returning(),
};
