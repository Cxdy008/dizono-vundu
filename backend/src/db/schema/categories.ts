import { randomUUIDv7 } from "bun";
import { relations } from "drizzle-orm";
import { pgTable, uuid, varchar } from "drizzle-orm/pg-core";
import { posts } from "./posts";

export const categories = pgTable("categories", {
  id: uuid("id").primaryKey().notNull().$defaultFn(() => randomUUIDv7()),
  name: varchar("name").notNull(),
  slug: varchar("slug").unique().notNull(),
});

export const categoriesRelations = relations(categories, ({ many }) => ({
  posts: many(posts),
}));
