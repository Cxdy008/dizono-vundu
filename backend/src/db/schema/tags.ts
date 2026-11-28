import { v7 as randomUUIDv7 } from "uuid";
import { relations } from "drizzle-orm";
import { pgTable, uuid, varchar } from "drizzle-orm/pg-core";
import { postTags } from "./post-tags";

export const tags = pgTable("tags", {
  id: uuid("id").primaryKey().notNull().$defaultFn(() => randomUUIDv7()),
  name: varchar("name").notNull(),
  slug: varchar("slug").unique().notNull(),
});

export const tagsRelations = relations(tags, ({ many }) => ({
  posts: many(postTags),
}));
