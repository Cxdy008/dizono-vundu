// Pure search for the command palette: no React, so it can be tested on its own.
// Matching ignores case and accents ("projeto" finds "Projéto"), over titles and
// technologies (projects) or titles and tags (posts), and pages by their label.

export type Segment = { text: string; match: boolean };

export type Action =
  | { kind: "route"; to: string }
  | { kind: "external"; href: string };

export type PaletteItem = {
  id: string;
  group: string;
  label: string;
  meta: string;
  action: Action;
  /** Extra text that matches but isn't shown in the label (technologies, tags). */
  keywords?: string[];
};

export type ResultItem = PaletteItem & { labelParts: Segment[]; metaParts: Segment[] };

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Splits `text` around the first case- and accent-insensitive occurrence of `query`. */
export function highlight(text: string, query: string): Segment[] {
  const q = fold(query.trim());
  if (!q) return [{ text, match: false }];
  // Folding keeps one character per character for the Latin text we deal with, so the
  // index found in the folded string is valid in the original.
  const at = fold(text).indexOf(q);
  if (at < 0) return [{ text, match: false }];
  return [
    { text: text.slice(0, at), match: false },
    { text: text.slice(at, at + q.length), match: true },
    { text: text.slice(at + q.length), match: false },
  ].filter((part) => part.text);
}

const hasMatch = (parts: Segment[]) => parts.some((part) => part.match);

/**
 * Items whose label or keywords contain the query, in their given order. When only a
 * keyword matches, it is appended to the meta ("project · PostgreSQL") so the reason shows.
 */
export function search(items: PaletteItem[], query: string): ResultItem[] {
  const q = query.trim();
  if (!q) return items.map((item) => ({ ...item, labelParts: [{ text: item.label, match: false }], metaParts: [{ text: item.meta, match: false }] }));
  const results: ResultItem[] = [];
  for (const item of items) {
    const labelParts = highlight(item.label, q);
    if (hasMatch(labelParts)) {
      results.push({ ...item, labelParts, metaParts: [{ text: item.meta, match: false }] });
      continue;
    }
    const keyword = item.keywords?.find((k) => hasMatch(highlight(k, q)));
    if (keyword) {
      results.push({ ...item, labelParts, metaParts: [{ text: `${item.meta} · `, match: false }, ...highlight(keyword, q)] });
    }
  }
  return results;
}
