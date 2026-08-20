import * as categories from "./categories";
import * as posts from "./posts";
import * as postTags from "./post-tags";
import * as tags from "./tags";
import * as projects from "./projects";

export const schema = {
  ...categories,
  ...posts,
  ...postTags,
  ...tags,
  ...projects,
};

export * from "./categories";
export * from "./posts";
export * from "./post-tags";
export * from "./tags";
export * from "./projects";
