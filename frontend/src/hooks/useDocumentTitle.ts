import { useEffect } from "react";

const SITE = "Dizono Vundu";

/** Sets the tab title ("Projects — Dizono Vundu") and the description used when the page is shared. */
export function useDocumentTitle(title: string | null, description?: string) {
  useEffect(() => {
    document.title = title ? `${title} — ${SITE}` : SITE;
    if (description) document.querySelector('meta[name="description"]')?.setAttribute("content", description);
  }, [title, description]);
}
