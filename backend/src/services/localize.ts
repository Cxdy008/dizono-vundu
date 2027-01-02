import type { Lang } from "@/models/lang";
import { translationsRepository } from "@/repositories/translationsRepository";

// Swap in a translation when the reader asked for a language other than the original.
// `lang` on the result is always the language actually served, so the site can say
// "only in English" when it got the original back.

type PostLike = { id: string; lang: string; title: string; summary: string };
type ProjectLike = { id: string; lang: string; title: string; description: string };

const needing = <T extends { id: string; lang: string }>(items: T[], lang: Lang | undefined) =>
  lang ? items.filter((item) => item.lang !== lang).map((item) => item.id) : [];

export async function localizePosts<T extends PostLike & { readingMinutes?: number }>(items: T[], lang?: Lang): Promise<T[]> {
  const ids = needing(items, lang);
  if (!ids.length) return items;
  const byId = new Map((await translationsRepository.postsIn(ids, lang!)).map((row) => [row.postId, row]));
  return items.map((item) => {
    const t = byId.get(item.id);
    if (!t) return item;
    return { ...item, lang: lang!, title: t.title, summary: t.summary, ...(item.readingMinutes === undefined ? {} : { readingMinutes: t.readingMinutes }) };
  });
}

export async function localizePost<T extends PostLike & { content: string }>(post: T, lang?: Lang): Promise<T> {
  if (!lang || post.lang === lang) return post;
  const t = await translationsRepository.findPost(post.id, lang);
  return t ? { ...post, lang, title: t.title, summary: t.summary, content: t.content } : post;
}

export async function localizeProjects<T extends ProjectLike>(items: T[], lang?: Lang): Promise<T[]> {
  const ids = needing(items, lang);
  if (!ids.length) return items;
  const byId = new Map((await translationsRepository.projectsIn(ids, lang!)).map((row) => [row.projectId, row]));
  return items.map((item) => {
    const t = byId.get(item.id);
    return t ? { ...item, lang: lang!, title: t.title ?? item.title, description: t.description } : item;
  });
}

/**
 * A translation may leave out the long write-up; the original's is then shown, and
 * `contentLang` says which language the write-up is in (it can differ from `lang`).
 */
export async function localizeProject<T extends ProjectLike & { content: string | null }>(project: T, lang?: Lang): Promise<T & { contentLang: string }> {
  const original = { ...project, contentLang: project.lang };
  if (!lang || project.lang === lang) return original;
  const t = await translationsRepository.findProject(project.id, lang);
  if (!t) return original;
  return {
    ...project,
    lang,
    title: t.title ?? project.title,
    description: t.description,
    content: t.content ?? project.content,
    contentLang: t.content ? lang : project.lang,
  };
}

/** Adds `translations` (the languages each item is translated into), for the admin's lists. */
export async function withTranslationLangs<T extends { id: string }>(items: T[], kind: "posts" | "projects"): Promise<(T & { translations: string[] })[]> {
  const ids = items.map((item) => item.id);
  const rows = kind === "posts" ? await translationsRepository.postLangs(ids) : await translationsRepository.projectLangs(ids);
  const byId = new Map<string, string[]>();
  for (const row of rows) byId.set(row.id, [...(byId.get(row.id) ?? []), row.lang].sort());
  return items.map((item) => ({ ...item, translations: byId.get(item.id) ?? [] }));
}
