import { db } from "@/db/client";
import { postTags, posts } from "@/db/schema";
import { eq } from "drizzle-orm";

export const postsRepository = {
  findAll: () => db.query.posts.findMany({
    with: { category: true, tags: { with: { tag: true } } },
  }),
  findById: (id: string) => db.query.posts.findFirst({
    where: (posts, { eq }) => eq(posts.id, id),
    with: { category: true, tags: { with: { tag: true } } },
  }),
  findBySlug: (slug: string) => db.query.posts.findFirst({
    where: (posts, { eq }) => eq(posts.slug, slug),
  }),
  create: (post: typeof posts.$inferInsert) => db.insert(posts).values(post).returning(),
  createWithTags: (post: typeof posts.$inferInsert, tagIds: string[]) => db.transaction(async (tx) => {
    const [created] = await tx.insert(posts).values(post).returning();
    if (tagIds.length) await tx.insert(postTags).values(tagIds.map((tagId) => ({ postId: created.id, tagId })));
    return created;
  }),
  update: (id: string, post: Partial<typeof posts.$inferInsert>) =>
    db.update(posts).set(post).where(eq(posts.id, id)).returning(),
  updateWithTags: (id: string, post: Partial<typeof posts.$inferInsert>, tagIds: string[] | undefined) =>
    db.transaction(async (tx) => {
      const [updated] = await tx.update(posts).set(post).where(eq(posts.id, id)).returning();
      if (tagIds) {
        await tx.delete(postTags).where(eq(postTags.postId, id));
        if (tagIds.length) await tx.insert(postTags).values(tagIds.map((tagId) => ({ postId: id, tagId })));
      }
      return updated;
    }),
  delete: (id: string) => db.delete(posts).where(eq(posts.id, id)).returning(),
};
