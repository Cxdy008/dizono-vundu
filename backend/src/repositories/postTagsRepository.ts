import { db } from "@/db/client";
import { postTags } from "@/db/schema";
import { and, eq } from "drizzle-orm";

export const postTagsRepository = {
  findByPostId: (postId: string) => db.query.postTags.findMany({
    where: (postTags, { eq }) => eq(postTags.postId, postId),
    with: { tag: true },
  }),
  create: (postId: string, tagId: string) =>
    db.insert(postTags).values({ postId, tagId }).returning(),
  delete: (postId: string, tagId: string) =>
    db.delete(postTags)
      .where(and(eq(postTags.postId, postId), eq(postTags.tagId, tagId)))
      .returning(),
  replaceForPost: (postId: string, tagIds: string[]) => db.transaction(async (tx) => {
    await tx.delete(postTags).where(eq(postTags.postId, postId));
    if (tagIds.length) await tx.insert(postTags).values(tagIds.map((tagId) => ({ postId, tagId })));
  }),
};
