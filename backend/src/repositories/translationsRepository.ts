import { db } from "@/db/client";
import { readingMinutes } from "@/db/readingMinutes";
import { postTranslations, projectTranslations } from "@/db/schema";
import type { Lang } from "@/models/lang";
import { and, asc, eq, inArray } from "drizzle-orm";

export const translationsRepository = {
  /** Which languages each of these posts is translated into (for the admin's lists). */
  postLangs: (postIds: string[]) => postIds.length
    ? db.select({ id: postTranslations.postId, lang: postTranslations.lang }).from(postTranslations).where(inArray(postTranslations.postId, postIds))
    : Promise.resolve([]),
  projectLangs: (projectIds: string[]) => projectIds.length
    ? db.select({ id: projectTranslations.projectId, lang: projectTranslations.lang }).from(projectTranslations).where(inArray(projectTranslations.projectId, projectIds))
    : Promise.resolve([]),
  /** Title, summary and reading time of these posts in `lang`, for lists (no content). */
  postsIn: (postIds: string[], lang: Lang) => db.select({
    postId: postTranslations.postId,
    title: postTranslations.title,
    summary: postTranslations.summary,
    readingMinutes: readingMinutes(postTranslations.content),
  }).from(postTranslations).where(and(eq(postTranslations.lang, lang), inArray(postTranslations.postId, postIds))),
  findPost: (postId: string, lang: Lang) => db.query.postTranslations.findFirst({
    where: (t, { and, eq }) => and(eq(t.postId, postId), eq(t.lang, lang)),
  }),
  listForPost: (postId: string) => db.select().from(postTranslations)
    .where(eq(postTranslations.postId, postId)).orderBy(asc(postTranslations.lang)),
  upsertPost: (row: typeof postTranslations.$inferInsert) => db.insert(postTranslations).values(row)
    .onConflictDoUpdate({
      target: [postTranslations.postId, postTranslations.lang],
      set: { title: row.title, summary: row.summary, content: row.content, updatedAt: new Date() },
    }).returning(),
  deletePost: (postId: string, lang: Lang) => db.delete(postTranslations)
    .where(and(eq(postTranslations.postId, postId), eq(postTranslations.lang, lang))).returning(),

  /** Title and description of these projects in `lang`, for lists (no write-up). */
  projectsIn: (projectIds: string[], lang: Lang) => db.select({
    projectId: projectTranslations.projectId,
    title: projectTranslations.title,
    description: projectTranslations.description,
  }).from(projectTranslations).where(and(eq(projectTranslations.lang, lang), inArray(projectTranslations.projectId, projectIds))),
  findProject: (projectId: string, lang: Lang) => db.query.projectTranslations.findFirst({
    where: (t, { and, eq }) => and(eq(t.projectId, projectId), eq(t.lang, lang)),
  }),
  listForProject: (projectId: string) => db.select().from(projectTranslations)
    .where(eq(projectTranslations.projectId, projectId)).orderBy(asc(projectTranslations.lang)),
  upsertProject: (row: typeof projectTranslations.$inferInsert) => db.insert(projectTranslations).values(row)
    .onConflictDoUpdate({
      target: [projectTranslations.projectId, projectTranslations.lang],
      set: { title: row.title ?? null, description: row.description, content: row.content ?? null, updatedAt: new Date() },
    }).returning(),
  deleteProject: (projectId: string, lang: Lang) => db.delete(projectTranslations)
    .where(and(eq(projectTranslations.projectId, projectId), eq(projectTranslations.lang, lang))).returning(),
};
