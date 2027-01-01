// Same rule as the API's list (backend postsRepository): words / 220, rounded up, at least 1.
export const readingMinutes = (text: string) => Math.max(1, Math.ceil((text.trim().match(/\S+/g)?.length ?? 0) / 220));
