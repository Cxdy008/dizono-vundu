import { sql, type AnyColumn } from "drizzle-orm";

const WORDS_PER_MINUTE = 220;

/** Reading time in SQL: words / 220, rounded up, at least 1. Same rule as the frontend's readingTime.ts. */
export const readingMinutes = (content: AnyColumn) =>
  sql<number>`greatest(1, ceil(coalesce(array_length(regexp_split_to_array(trim(${content}), '\\s+'), 1), 0) / ${WORDS_PER_MINUTE}::numeric))::int`;
