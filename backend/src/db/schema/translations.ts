import { relations } from "drizzle-orm";
import { pgTable, primaryKey, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";
import { posts } from "./posts";
import { projects } from "./projects";

/** A post in another language than its original (`posts.lang`). One row per post and language. */
export const postTranslations = pgTable(
  "post_translations",
  {
    postId: uuid("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
    lang: varchar("lang", { length: 2 }).notNull(),
    title: varchar("title").notNull(),
    summary: text("summary").notNull(),
    content: text("content").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").$onUpdate(() => new Date()).defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.postId, table.lang] })],
);

/** A project in another language. A null title or write-up falls back to the original's. */
export const projectTranslations = pgTable(
  "project_translations",
  {
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    lang: varchar("lang", { length: 2 }).notNull(),
    title: varchar("title"),
    description: text("description").notNull(),
    content: text("content"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").$onUpdate(() => new Date()).defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.projectId, table.lang] })],
);

export const postTranslationsRelations = relations(postTranslations, ({ one }) => ({
  post: one(posts, { fields: [postTranslations.postId], references: [posts.id] }),
}));

export const projectTranslationsRelations = relations(projectTranslations, ({ one }) => ({
  project: one(projects, { fields: [projectTranslations.projectId], references: [projects.id] }),
}));
