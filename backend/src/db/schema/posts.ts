import { v7 as randomUUIDv7 } from "uuid";
import { relations } from "drizzle-orm";
import {
  boolean,
  text,
  timestamp,
  uuid,
  varchar,
  pgTable,
} from "drizzle-orm/pg-core";
import { categories } from "./categories";
import { postTags } from "./post-tags";

export const posts = pgTable("posts", {
  id: uuid("id").primaryKey().notNull().$defaultFn(() => randomUUIDv7()),
  title: varchar("title").notNull(),
  slug: varchar("slug").notNull().unique(),
  summary: text("summary").notNull(),
  content: text("content").notNull(),
  coverImage: text("cover_image"),
  /** Original language ("en" | "pt"); translations live in the translations tables. */
  lang: varchar("lang", { length: 2 }).default("en").notNull(),
  published: boolean("published").default(false).notNull(),
  publishedAt: timestamp("published_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .$onUpdate(() => new Date())
    .defaultNow()
    .notNull(),
  categoryId: uuid("category_id")
    .notNull()
    .references(() => categories.id, { onDelete: "restrict" }),
});

export const postsRelations = relations(posts, ({ one, many }) => ({
  category: one(categories, {
    fields: [posts.categoryId],
    references: [categories.id],
  }),
  tags: many(postTags),
}));
