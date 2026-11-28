import * as categories from "./categories";
import * as posts from "./posts";
import * as postTags from "./post-tags";
import * as tags from "./tags";
import * as projects from "./projects";
import * as users from "./users";
import * as loginAttempts from "./login-attempts";

export const schema = {
  ...categories,
  ...posts,
  ...postTags,
  ...tags,
  ...projects,
  ...users,
  ...loginAttempts,
};

export * from "./categories";
export * from "./posts";
export * from "./post-tags";
export * from "./tags";
export * from "./projects";
export * from "./users";
export * from "./login-attempts";
