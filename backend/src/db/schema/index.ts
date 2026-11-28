import * as categories from "./categories";
import * as posts from "./posts";
import * as postTags from "./post-tags";
import * as tags from "./tags";
import * as projects from "./projects";
import * as users from "./users";

export const schema = {
  ...categories,
  ...posts,
  ...postTags,
  ...tags,
  ...projects,
  ...users,
};

export * from "./categories";
export * from "./posts";
export * from "./post-tags";
export * from "./tags";
export * from "./projects";
export * from "./users";
