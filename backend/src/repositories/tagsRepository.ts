import { db } from "@/db/client";
import { postTags, tags } from "@/db/schema";
import type { CreateTag, UpdateTag } from "@/models/tags";
import { asc, eq, getTableColumns, inArray, sql } from "drizzle-orm";

export const tagsRepository = {
  /** Every tag with how many posts (drafts included) use it, by name. */
  findAll: () => db.select({ ...getTableColumns(tags), postCount: sql<number>`count(${postTags.postId})::int` })
    .from(tags).leftJoin(postTags, eq(postTags.tagId, tags.id))
    .groupBy(tags.id).orderBy(asc(tags.name)),
  findById: (id: string) => db.query.tags.findFirst({
    where: (tags, { eq }) => eq(tags.id, id),
  }),
  findBySlug: (slug: string) => db.query.tags.findFirst({
    where: (tags, { eq }) => eq(tags.slug, slug),
  }),
  findByIds: (ids: string[]) => ids.length ? db.select().from(tags).where(inArray(tags.id, ids)) : [],
  create: (tag: CreateTag) => db.insert(tags).values(tag).returning(),
  update: (id: string, tag: UpdateTag) =>
    db.update(tags).set(tag).where(eq(tags.id, id)).returning(),
  delete: (id: string) => db.delete(tags).where(eq(tags.id, id)).returning(),
};
