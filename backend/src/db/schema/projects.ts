import { v7 as randomUUIDv7 } from "uuid";
import {
  uuid,
  varchar,
  text,
  pgTable,
  integer,
  boolean,
  timestamp,
} from "drizzle-orm/pg-core"

export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().notNull().$defaultFn(() => randomUUIDv7()),
  title: varchar().notNull(),
  slug: varchar().notNull().unique(),
  description: text().notNull(),
  /** Optional long write-up in Markdown (problem, decisions, what I'd change). */
  content: text(),
  technologies: varchar().array().notNull(),
  githubUrl: text("github_url").notNull(),
  deployUrl: text("deploy_url"),
  imageUrl: text("image_url"),
  /** Original language ("en" | "pt"); translations live in the translations tables. */
  lang: varchar("lang", { length: 2 }).default("en").notNull(),
  featured: boolean().default(false).notNull(),
  order: integer(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .$onUpdate(() => new Date())
    .defaultNow()
    .notNull(),
});
